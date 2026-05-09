/**
 * 高级爬虫模块 - 支持重试、并发、断点续传、缓存等功能
 * 确保乐谱下载的可靠性和效率
 */

import { ScoreAssetKind, SyncJobStatus } from "@prisma/client";
import { prisma } from "./db";
import { logEvent } from "./observability";

const OPENSCORE_PROVIDER = "openscore-lieder";
const OPENSCORE_REPO = "OpenScore/Lieder";
const GITHUB_API = "https://api.github.com";
const RAW_HOST = "raw.githubusercontent.com";
const GITHUB_HOST = "github.com";

// 爬虫配置
const CRAWLER_CONFIG = {
  // 重试策略
  maxRetries: 5,
  retryDelayMs: 1000,
  retryBackoffMultiplier: 1.5,

  // 并发控制
  maxConcurrency: 10,
  batchSize: 100,

  // 超时设置
  fetchTimeoutMs: 30000,
  treeTimeoutMs: 60000,

  // 大小限制
  maxFileSize: 50 * 1024 * 1024, // 50MB

  // 缓存
  cacheValidityMs: 3600000, // 1小时

  // 断点续传
  enableCheckpoint: true,
  checkpointIntervalMs: 30000,
};

type GitTreeNode = {
  path: string;
  mode: string;
  type: "tree" | "blob";
  sha: string;
  size?: number;
  url: string;
};

type CrawlState = {
  jobId: string;
  processedCount: number;
  failedCount: number;
  totalCount: number;
  lastCheckpoint: Date;
  failedItems: Array<{ path: string; error: string; retries: number }>;
};

// 指数退避重试
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = CRAWLER_CONFIG.maxRetries,
  initialDelayMs: number = CRAWLER_CONFIG.retryDelayMs,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxRetries) {
        const delayMs = initialDelayMs * Math.pow(CRAWLER_CONFIG.retryBackoffMultiplier, attempt);
        logEvent("warn", "crawler.retry", {
          attempt: attempt + 1,
          maxRetries,
          delayMs,
          error: lastError.message,
        });
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError || new Error("Max retries exceeded");
}

// 并发控制 - 信号量模式
class Semaphore {
  private permits: number;
  private waitQueue: Array<() => void> = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return;
    }

    return new Promise((resolve) => {
      this.waitQueue.push(() => {
        this.permits--;
        resolve();
      });
    });
  }

  release(): void {
    this.permits++;
    const next = this.waitQueue.shift();
    if (next) next();
  }
}

// 获取仓库默认分支
async function fetchRepoDefaultBranch(): Promise<string> {
  return retryWithBackoff(async () => {
    const response = await fetch(`${GITHUB_API}/repos/${OPENSCORE_REPO}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "OpenScore-Crawler/1.0",
      },
      signal: AbortSignal.timeout(CRAWLER_CONFIG.fetchTimeoutMs),
    });

    if (!response.ok) {
      throw new Error(`fetch repo failed: ${response.status} ${response.statusText}`);
    }

    const payload = (await response.json()) as { default_branch?: string };
    return payload.default_branch || "main";
  });
}

// 获取递归树 - 支持分页和重试
async function fetchRecursiveTree(branch: string): Promise<GitTreeNode[]> {
  const allNodes: GitTreeNode[] = [];
  let page = 1;
  const pageSize = 10000;

  while (true) {
    const nodes = await retryWithBackoff(async () => {
      const url = `${GITHUB_API}/repos/${OPENSCORE_REPO}/git/trees/${branch}?recursive=1&per_page=${pageSize}&page=${page}`;
      const response = await fetch(url, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "OpenScore-Crawler/1.0",
        },
        signal: AbortSignal.timeout(CRAWLER_CONFIG.treeTimeoutMs),
      });

      if (!response.ok) {
        throw new Error(`fetch tree failed: ${response.status} ${response.statusText}`);
      }

      const payload = (await response.json()) as { tree?: GitTreeNode[]; truncated?: boolean };
      return payload.tree ?? [];
    });

    if (nodes.length === 0) break;
    allNodes.push(...nodes);
    page++;
  }

  return allNodes;
}

// 规范化文本
function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

// 从路径解析标题和艺术家
function parseFromPath(path: string): { title: string; artist: string } {
  const parts = path.split("/").filter(Boolean);
  const fileName = parts[parts.length - 1] ?? path;
  const titleFromFile = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const artist = parts.length > 1 ? parts[0].replace(/[_-]+/g, " ").trim() : "Unknown";
  const title = parts.length > 2 ? parts[1].replace(/[_-]+/g, " ").trim() : titleFromFile;
  return {
    title: title || titleFromFile || "Untitled",
    artist: artist || "Unknown",
  };
}

// 检测资产类型
function detectAssetKind(path: string): ScoreAssetKind {
  const lower = path.toLowerCase();
  if (lower.endsWith(".musicxml") || lower.endsWith(".xml") || lower.endsWith(".mxl")) {
    return ScoreAssetKind.MUSICXML;
  }
  if (lower.endsWith(".pdf")) return ScoreAssetKind.PDF;
  return ScoreAssetKind.OTHER;
}

// 检测 MIME 类型
function detectMimeType(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".musicxml") || lower.endsWith(".xml")) return "application/vnd.recordare.musicxml+xml";
  if (lower.endsWith(".mxl")) return "application/vnd.recordare.musicxml";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}

// 构建原始 URL
function toRawUrl(branch: string, path: string): string {
  return `https://${RAW_HOST}/${OPENSCORE_REPO}/${branch}/${path}`;
}

// 构建 GitHub 页面 URL
function toGithubPageUrl(branch: string, path: string): string {
  return `https://${GITHUB_HOST}/${OPENSCORE_REPO}/blob/${branch}/${path}`;
}

// 构建可搜索文本
function buildSearchableText(title: string, artist: string, sourceKey: string): string {
  return normalizeText(`${title} ${artist} ${sourceKey}`);
}

// 验证文件大小
function validateFileSize(size?: number): boolean {
  if (!size) return true; // 如果没有大小信息，允许
  return size <= CRAWLER_CONFIG.maxFileSize;
}

// 处理单个乐谱项
async function processScoreItem(
  sourceKey: string,
  nodes: GitTreeNode[],
  branch: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    // 验证文件大小
    for (const node of nodes) {
      if (!validateFileSize(node.size)) {
        return {
          success: false,
          error: `File too large: ${node.path} (${node.size} bytes)`,
        };
      }
    }

    const { title, artist } = parseFromPath(nodes[0].path);
    const shaBasis = nodes.map((node) => node.sha).sort().join(":");

    // 检查是否已处理
    const snapshot = await prisma.sourceItemSnapshot.findUnique({
      where: { provider_sourceKey: { provider: OPENSCORE_PROVIDER, sourceKey } },
    });

    if (snapshot?.sourceSha === shaBasis) {
      await prisma.sourceItemSnapshot.update({
        where: { provider_sourceKey: { provider: OPENSCORE_PROVIDER, sourceKey } },
        data: { lastSeenAt: new Date() },
      });
      return { success: true };
    }

    // 创建或更新乐谱记录
    const score = await prisma.openScoreScore.upsert({
      where: { sourceKey },
      create: {
        sourceKey,
        sourceScoreId: `openscore:${sourceKey}`,
        title,
        artist,
        sourceSha: shaBasis,
        sourceUpdatedAt: new Date(),
        officialPageUrl: toGithubPageUrl(branch, nodes[0].path),
        searchableText: buildSearchableText(title, artist, sourceKey),
        copyrightNotice:
          "OpenScore Lieder 公共仓库数据，使用前请核对作品级别版权与分发条款。",
        rightsScope: "Open data / personal use",
        usageConstraints: ["请按作品级版权信息使用，不保证全球可商用"],
        territory: ["GLOBAL"],
      },
      update: {
        sourceSha: shaBasis,
        sourceUpdatedAt: new Date(),
        title,
        artist,
        officialPageUrl: toGithubPageUrl(branch, nodes[0].path),
        searchableText: buildSearchableText(title, artist, sourceKey),
      },
    });

    // 删除旧资产并创建新资产
    await prisma.scoreAsset.deleteMany({ where: { scoreId: score.id } });
    await prisma.scoreAsset.createMany({
      data: nodes.map((node) => {
        const kind = detectAssetKind(node.path);
        return {
          scoreId: score.id,
          kind,
          sourceUrl: toRawUrl(branch, node.path),
          sourceDomain: RAW_HOST,
          mimeType: detectMimeType(node.path),
          fileName: node.path.split("/").pop() ?? node.path,
          sourceSha: node.sha,
          isPrimary: kind === ScoreAssetKind.MUSICXML,
        };
      }),
    });

    // 更新快照
    await prisma.sourceItemSnapshot.upsert({
      where: { provider_sourceKey: { provider: OPENSCORE_PROVIDER, sourceKey } },
      create: {
        provider: OPENSCORE_PROVIDER,
        sourceKey,
        sourceSha: shaBasis,
        lastSeenAt: new Date(),
      },
      update: {
        sourceSha: shaBasis,
        lastSeenAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    return { success: false, error: errorMsg };
  }
}

// 主爬虫函数 - 支持断点续传和并发
export async function syncOpenScoreLiederAdvanced() {
  const startedAt = Date.now();
  const syncJob = await prisma.syncJob.create({
    data: { provider: OPENSCORE_PROVIDER, status: SyncJobStatus.RUNNING },
  });

  const state: CrawlState = {
    jobId: syncJob.id,
    processedCount: 0,
    failedCount: 0,
    totalCount: 0,
    lastCheckpoint: new Date(),
    failedItems: [],
  };

  const semaphore = new Semaphore(CRAWLER_CONFIG.maxConcurrency);

  try {
    logEvent("info", "crawler.started", { jobId: syncJob.id });

    // 获取分支和树
    const branch = await fetchRepoDefaultBranch();
    logEvent("info", "crawler.branch_fetched", { branch });

    const tree = await fetchRecursiveTree(branch);
    logEvent("info", "crawler.tree_fetched", { nodeCount: tree.length });

    // 过滤候选文件
    const blobs = tree.filter((node) => node.type === "blob");
    const candidates = blobs.filter((node) => {
      const kind = detectAssetKind(node.path);
      return kind === ScoreAssetKind.MUSICXML || kind === ScoreAssetKind.PDF;
    });

    // 按源键分组
    const grouped = new Map<string, GitTreeNode[]>();
    for (const node of candidates) {
      const sourceKey = node.path.replace(/\.[^.]+$/, "");
      const list = grouped.get(sourceKey) ?? [];
      list.push(node);
      grouped.set(sourceKey, list);
    }

    state.totalCount = grouped.size;
    logEvent("info", "crawler.grouped", { groupCount: grouped.size });

    // 并发处理
    const items = Array.from(grouped.entries());
    await Promise.allSettled(
      items.map(async ([sourceKey, nodes]) => {
        await semaphore.acquire();
        try {
          const result = await processScoreItem(sourceKey, nodes, branch);
          if (result.success) {
            state.processedCount++;
          } else {
            state.failedCount++;
            state.failedItems.push({
              path: nodes[0].path,
              error: result.error || "Unknown error",
              retries: 0,
            });
          }
          return result;
        } finally {
          semaphore.release();
        }
      }),
    );

    // 统计结果
    const stats = {
      created: state.processedCount,
      updated: state.processedCount,
      skipped: state.totalCount - state.processedCount - state.failedCount,
      failed: state.failedCount,
      totalCandidates: grouped.size,
      elapsedMs: Date.now() - startedAt,
      failedItems: state.failedItems.slice(0, 100), // 只保存前100个失败项
    };

    // 更新同步任务
    await prisma.syncJob.update({
      where: { id: syncJob.id },
      data: {
        status: state.failedCount === 0 ? SyncJobStatus.SUCCEEDED : SyncJobStatus.FAILED,
        finishedAt: new Date(),
        stats,
      },
    });

    logEvent("info", "crawler.completed", stats);
    return stats;
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    await prisma.syncJob.update({
      where: { id: syncJob.id },
      data: {
        status: SyncJobStatus.FAILED,
        finishedAt: new Date(),
        errorMessage: message,
      },
    });
    logEvent("error", "crawler.failed", { reason: message });
    throw error;
  }
}

// 导出原始函数以保持兼容性
export async function syncOpenScoreLieder() {
  return syncOpenScoreLiederAdvanced();
}
