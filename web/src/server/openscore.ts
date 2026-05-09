import { ScoreAssetKind, SyncJobStatus, type OpenScoreScore, type ScoreAsset } from "@prisma/client";
import type { ScoreItem, SearchQuery } from "@/types/score";
import { prisma } from "./db";
import { logEvent } from "./observability";

const OPENSCORE_PROVIDER = "openscore-lieder";
const OPENSCORE_SOURCE = "OpenScore Lieder";
const OPENSCORE_REPO = "OpenScore/Lieder";
const GITHUB_API = "https://api.github.com";
const RAW_HOST = "raw.githubusercontent.com";
const GITHUB_HOST = "github.com";

const allowedProxyDomains = new Set([RAW_HOST, "raw.github.com"]);
const maxProxyBytes = 15 * 1024 * 1024;
const proxyTimeoutMs = 12_000;

type GitTreeNode = {
  path: string;
  mode: string;
  type: "tree" | "blob";
  sha: string;
  size?: number;
  url: string;
};

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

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

function detectAssetKind(path: string): ScoreAssetKind {
  const lower = path.toLowerCase();
  if (lower.endsWith(".musicxml") || lower.endsWith(".xml") || lower.endsWith(".mxl")) {
    return ScoreAssetKind.MUSICXML;
  }
  if (lower.endsWith(".pdf")) return ScoreAssetKind.PDF;
  return ScoreAssetKind.OTHER;
}

function detectMimeType(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".musicxml") || lower.endsWith(".xml")) return "application/vnd.recordare.musicxml+xml";
  if (lower.endsWith(".mxl")) return "application/vnd.recordare.musicxml";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}

function toRawUrl(branch: string, path: string): string {
  return `https://${RAW_HOST}/${OPENSCORE_REPO}/${branch}/${path}`;
}

function toGithubPageUrl(branch: string, path: string): string {
  return `https://${GITHUB_HOST}/${OPENSCORE_REPO}/blob/${branch}/${path}`;
}

function buildSearchableText(title: string, artist: string, sourceKey: string): string {
  return normalizeText(`${title} ${artist} ${sourceKey}`);
}

function toScoreItem(score: OpenScoreScore & { assets: ScoreAsset[] }): ScoreItem {
  const musicXmlAsset = score.assets.find((asset) => asset.kind === ScoreAssetKind.MUSICXML && asset.isPrimary);
  const fallbackAsset = score.assets.find((asset) => asset.isPrimary) ?? score.assets[0];
  const previewAsset = musicXmlAsset ?? fallbackAsset;
  const downloadAsset = fallbackAsset;
  return {
    id: score.id,
    title: score.title,
    artist: score.artist,
    source: OPENSCORE_SOURCE,
    sourceScoreId: score.sourceScoreId,
    previewUrl: previewAsset ? `/api/files/${previewAsset.id}/view` : undefined,
    downloadUrl: downloadAsset ? `/api/files/${downloadAsset.id}/download` : undefined,
    officialPageUrl: score.officialPageUrl,
    format: musicXmlAsset ? "musicxml" : "mixed",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: Boolean(downloadAsset),
    copyrightNotice: score.copyrightNotice,
    updatedAt: score.updatedAt.toISOString(),
    rightsScope: score.rightsScope ?? "Open data / personal use",
    territory: score.territory.length ? score.territory : ["GLOBAL"],
    usageConstraints: score.usageConstraints,
    providerHealth: "healthy",
    assetId: previewAsset?.id,
    previewFileUrl: previewAsset ? `/api/files/${previewAsset.id}/view` : undefined,
    downloadFileUrl: downloadAsset ? `/api/files/${downloadAsset.id}/download` : undefined,
    hasMusicXml: Boolean(musicXmlAsset),
  };
}

async function fetchRepoDefaultBranch(): Promise<string> {
  const response = await fetch(`${GITHUB_API}/repos/${OPENSCORE_REPO}`, {
    headers: { Accept: "application/vnd.github+json" },
    next: { revalidate: 0 },
  });
  if (!response.ok) throw new Error(`fetch repo failed: ${response.status}`);
  const payload = (await response.json()) as { default_branch?: string };
  return payload.default_branch || "main";
}

async function fetchRecursiveTree(branch: string): Promise<GitTreeNode[]> {
  const response = await fetch(`${GITHUB_API}/repos/${OPENSCORE_REPO}/git/trees/${branch}?recursive=1`, {
    headers: { Accept: "application/vnd.github+json" },
    next: { revalidate: 0 },
  });
  if (!response.ok) throw new Error(`fetch tree failed: ${response.status}`);
  const payload = (await response.json()) as { tree?: GitTreeNode[] };
  return payload.tree ?? [];
}

export async function syncOpenScoreLieder() {
  const startedAt = Date.now();
  const syncJob = await prisma.syncJob.create({
    data: { provider: OPENSCORE_PROVIDER, status: SyncJobStatus.RUNNING },
  });
  try {
    const branch = await fetchRepoDefaultBranch();
    const tree = await fetchRecursiveTree(branch);
    const blobs = tree.filter((node) => node.type === "blob");
    const candidates = blobs.filter((node) => {
      const kind = detectAssetKind(node.path);
      return kind === ScoreAssetKind.MUSICXML || kind === ScoreAssetKind.PDF;
    });
    const grouped = new Map<string, GitTreeNode[]>();
    for (const node of candidates) {
      const sourceKey = node.path.replace(/\.[^.]+$/, "");
      const list = grouped.get(sourceKey) ?? [];
      list.push(node);
      grouped.set(sourceKey, list);
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    for (const [sourceKey, nodes] of grouped.entries()) {
      const shaBasis = nodes.map((node) => node.sha).sort().join(":");
      const snapshot = await prisma.sourceItemSnapshot.findUnique({
        where: { provider_sourceKey: { provider: OPENSCORE_PROVIDER, sourceKey } },
      });
      if (snapshot?.sourceSha === shaBasis) {
        skipped += 1;
        await prisma.sourceItemSnapshot.update({
          where: { provider_sourceKey: { provider: OPENSCORE_PROVIDER, sourceKey } },
          data: { lastSeenAt: new Date() },
        });
        continue;
      }

      const { title, artist } = parseFromPath(nodes[0].path);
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
      if (snapshot) updated += 1;
      else created += 1;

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
    }

    const stats = {
      created,
      updated,
      skipped,
      totalCandidates: grouped.size,
      elapsedMs: Date.now() - startedAt,
    };
    await prisma.syncJob.update({
      where: { id: syncJob.id },
      data: { status: SyncJobStatus.SUCCEEDED, finishedAt: new Date(), stats },
    });
    logEvent("info", "openscore.sync_succeeded", stats);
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
    logEvent("error", "openscore.sync_failed", { reason: message });
    throw error;
  }
}

export async function searchOpenScoreScores(query: SearchQuery): Promise<ScoreItem[]> {
  const normalized = normalizeText(query.q);
  const rows = await prisma.openScoreScore.findMany({
    where: {
      searchableText: { contains: normalized },
    },
    include: {
      assets: true,
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: Math.min(query.pageSize, 80),
  });
  const items = rows.map(toScoreItem);
  const byFree = query.freeOnly ? items.filter((item) => item.price === 0) : items;
  return byFree;
}

export async function getOpenScoreScoreById(id: string): Promise<ScoreItem | null> {
  const row = await prisma.openScoreScore.findUnique({
    where: { id },
    include: { assets: true },
  });
  return row ? toScoreItem(row) : null;
}

export async function getAssetById(assetId: string) {
  const client = prisma as unknown as {
    scoreAsset?: {
      findUnique: (args: { where: { id: string } }) => Promise<ScoreAsset | null>;
    };
  };
  if (!client.scoreAsset) {
    logEvent("warn", "openscore.scoreAsset_model_missing");
    return null;
  }
  return client.scoreAsset.findUnique({ where: { id: assetId } });
}

function validateProxyAsset(asset: ScoreAsset) {
  if (!allowedProxyDomains.has(asset.sourceDomain)) {
    throw new Error("Asset domain is not allowed");
  }
}

export async function proxyAsset(asset: ScoreAsset): Promise<Response> {
  validateProxyAsset(asset);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), proxyTimeoutMs);
  try {
    const upstream = await fetch(asset.sourceUrl, {
      signal: controller.signal,
      headers: { Accept: asset.mimeType },
      cache: "no-store",
    });
    if (!upstream.ok || !upstream.body) {
      throw new Error(`Upstream fetch failed: ${upstream.status}`);
    }
    let total = 0;
    const stream = new ReadableStream({
      async start(streamController) {
        const reader = upstream.body!.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              total += value.byteLength;
              if (total > maxProxyBytes) {
                throw new Error("Asset too large");
              }
              streamController.enqueue(value);
            }
          }
          streamController.close();
        } catch (error) {
          streamController.error(error);
        } finally {
          reader.releaseLock();
        }
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || asset.mimeType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}
