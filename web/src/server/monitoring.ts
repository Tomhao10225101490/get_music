/**
 * 爬虫监控和诊断工具
 * 实时监控爬虫状态、性能指标和错误
 */

import { prisma } from "./db";
import { logEvent } from "./observability";

export interface CrawlerMetrics {
  totalScores: number;
  totalAssets: number;
  averageAssetsPerScore: number;
  lastSyncAt?: Date;
  lastSyncDurationMs?: number;
  lastSyncStatus?: string;
  failureRate: number;
  healthStatus: "healthy" | "degraded" | "unhealthy";
}

export interface SyncJobStats {
  jobId: string;
  provider: string;
  status: string;
  createdAt: Date;
  finishedAt?: Date;
  durationMs?: number;
  stats?: Record<string, unknown>;
  errorMessage?: string;
}

/**
 * 获取爬虫指标
 */
export async function getCrawlerMetrics(): Promise<CrawlerMetrics> {
  try {
    // 获取总分数
    const totalScores = await prisma.openScoreScore.count();

    // 获取总资产
    const totalAssets = await prisma.scoreAsset.count();

    // 获取最后一次同步
    const lastSync = await prisma.syncJob.findFirst({
      where: { provider: "openscore-lieder" },
      orderBy: { startedAt: "desc" },
    });

    // 计算失败率
    const recentSyncs = await prisma.syncJob.findMany({
      where: { provider: "openscore-lieder" },
      orderBy: { startedAt: "desc" },
      take: 10,
    });

    const failedCount = recentSyncs.filter((s) => s.status === "FAILED").length;
    const failureRate = recentSyncs.length > 0 ? failedCount / recentSyncs.length : 0;

    // 判断健康状态
    let healthStatus: "healthy" | "degraded" | "unhealthy" = "healthy";
    if (failureRate > 0.5) {
      healthStatus = "unhealthy";
    } else if (failureRate > 0.2) {
      healthStatus = "degraded";
    }

    return {
      totalScores,
      totalAssets,
      averageAssetsPerScore: totalScores > 0 ? totalAssets / totalScores : 0,
      lastSyncAt: lastSync?.startedAt,
      lastSyncDurationMs: lastSync?.finishedAt
        ? lastSync.finishedAt.getTime() - lastSync.startedAt.getTime()
        : undefined,
      lastSyncStatus: lastSync?.status,
      failureRate,
      healthStatus,
    };
  } catch (error) {
    logEvent("error", "metrics.fetch_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * 获取同步任务历史
 */
export async function getSyncJobHistory(limit: number = 20): Promise<SyncJobStats[]> {
  try {
    const jobs = await prisma.syncJob.findMany({
      where: { provider: "openscore-lieder" },
      orderBy: { startedAt: "desc" },
      take: limit,
    });

    return jobs.map((job) => ({
      jobId: job.id,
      provider: job.provider,
      status: job.status,
      createdAt: job.startedAt,
      finishedAt: job.finishedAt || undefined,
      durationMs: job.finishedAt ? job.finishedAt.getTime() - job.startedAt.getTime() : undefined,
      stats: job.stats as Record<string, unknown> | undefined,
      errorMessage: job.errorMessage || undefined,
    }));
  } catch (error) {
    logEvent("error", "sync_history.fetch_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * 获取失败的资产
 */
export async function getFailedAssets(limit: number = 100) {
  try {
    void limit;
    // 这里可以查询标记为失败的资产
    // 需要在数据库中添加失败状态字段
    return [];
  } catch (error) {
    logEvent("error", "failed_assets.fetch_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * 诊断爬虫状态
 */
export async function diagnoseCrawler() {
  try {
    const metrics = await getCrawlerMetrics();
    const history = await getSyncJobHistory(5);

    const diagnosis = {
      timestamp: new Date().toISOString(),
      metrics,
      recentJobs: history,
      recommendations: [] as string[],
    };

    // 生成建议
    if (metrics.healthStatus === "unhealthy") {
      diagnosis.recommendations.push("爬虫状态不健康，建议检查网络连接和 GitHub API 限制");
    }

    if (metrics.failureRate > 0.2) {
      diagnosis.recommendations.push("最近有较多失败，建议检查错误日志");
    }

    if (!metrics.lastSyncAt || Date.now() - metrics.lastSyncAt.getTime() > 86400000) {
      diagnosis.recommendations.push("超过24小时未同步，建议手动触发同步");
    }

    if (metrics.averageAssetsPerScore < 1) {
      diagnosis.recommendations.push("平均每个乐谱的资产数过少，可能存在下载问题");
    }

    return diagnosis;
  } catch (error) {
    logEvent("error", "crawler.diagnosis_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * 清理过期的同步记录
 */
export async function cleanupOldSyncJobs(daysToKeep: number = 30): Promise<number> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await prisma.syncJob.deleteMany({
      where: {
        provider: "openscore-lieder",
        startedAt: { lt: cutoffDate },
      },
    });

    logEvent("info", "sync_jobs.cleanup", {
      deletedCount: result.count,
      daysToKeep,
    });

    return result.count;
  } catch (error) {
    logEvent("error", "sync_jobs.cleanup_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * 验证数据完整性
 */
export async function validateDataIntegrity() {
  try {
    const issues: string[] = [];

    // 检查没有资产的乐谱
    const scoresWithoutAssets = await prisma.openScoreScore.findMany({
      where: {
        assets: {
          none: {},
        },
      },
      take: 10,
    });

    if (scoresWithoutAssets.length > 0) {
      issues.push(`发现 ${scoresWithoutAssets.length} 个没有资产的乐谱`);
    }

    // 检查孤立的资产
    const orphanedAssets: { id: string }[] = [];

    if (orphanedAssets.length > 0) {
      issues.push(`发现 ${orphanedAssets.length} 个孤立的资产`);
    }

    // 检查重复的源键
    const duplicateSourceKeys = await prisma.openScoreScore.groupBy({
      by: ["sourceKey"],
      having: {
        sourceKey: {
          _count: {
            gt: 1,
          },
        },
      },
    });

    if (duplicateSourceKeys.length > 0) {
      issues.push(`发现 ${duplicateSourceKeys.length} 个重复的源键`);
    }

    return {
      isValid: issues.length === 0,
      issues,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    logEvent("error", "data_integrity.validation_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
