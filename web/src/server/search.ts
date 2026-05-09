import type { ScoreItem, SearchQuery, SearchResponse } from "@/types/score";
import { getCache, setCache } from "./cache";
import { providers } from "./providers";
import { logEvent } from "./observability";

const providerHealth = new Map<string, "healthy" | "degraded" | "down">();

function sortScores(items: ScoreItem[]): ScoreItem[] {
  return [...items].sort((a, b) => {
    if (a.price === 0 && b.price !== 0) return -1;
    if (a.price !== 0 && b.price === 0) return 1;
    if (a.quality === "hd" && b.quality !== "hd") return -1;
    if (a.quality !== "hd" && b.quality === "hd") return 1;
    return a.title.localeCompare(b.title);
  });
}

function dedupe(items: ScoreItem[]): ScoreItem[] {
  const map = new Map<string, ScoreItem>();
  for (const item of items) {
    const key = `${item.title.toLowerCase()}::${item.artist.toLowerCase()}::${item.source}`;
    if (!map.has(key)) map.set(key, item);
  }
  return [...map.values()];
}

function attachDownloadFallback(item: ScoreItem): ScoreItem {
  if (item.reviewStatus === "pending_manual_review") {
    return {
      ...item,
      downloadable: false,
      previewFileUrl: undefined,
      downloadFileUrl: undefined,
      eligibilityStatus: "blocked",
      eligibilityReason: item.reviewReason ?? "该来源待人工审核，当前不可分发",
      generationStatus: "blocked",
    };
  }
  const hasRealPreview = Boolean(item.previewFileUrl);
  const hasRealDownload = Boolean(item.downloadFileUrl);
  if (hasRealDownload) {
    return {
      ...item,
      downloadable: true,
      eligibilityStatus: "allowed",
      eligibilityReason: "来源提供真实原文件，允许站内直链分发",
      generationStatus: "ready",
    };
  }
  return {
    ...item,
    downloadable: false,
    previewFileUrl: hasRealPreview ? item.previewFileUrl : undefined,
    downloadFileUrl: undefined,
    eligibilityStatus: "blocked",
    eligibilityReason: "来源未提供可验证的原文件直链，已禁用自动生成下载",
    generationStatus: "blocked",
  };
}

export async function searchScores(query: SearchQuery): Promise<SearchResponse> {
  const cacheKey = `search:v4:${JSON.stringify(query)}`;
  const cached = await getCache<SearchResponse>(cacheKey);
  if (cached) return cached;

  const sortedProviders = [...providers].sort((a, b) => a.priority - b.priority);
  const resultsByProvider = await Promise.all(
    sortedProviders.map(async (provider) => {
      const attempts = 2;
      for (let i = 0; i < attempts; i += 1) {
        try {
          const rows = await provider.search(query);
          providerHealth.set(provider.id, i === 0 ? "healthy" : "degraded");
          return rows;
        } catch (error) {
          if (i === attempts - 1) {
            providerHealth.set(provider.id, "down");
            logEvent("warn", "provider.search_failed", {
              providerId: provider.id,
              reason: error instanceof Error ? error.message : "unknown",
            });
            return [];
          }
          await new Promise((resolve) => setTimeout(resolve, 250 * (i + 1)));
        }
      }
      return [];
    }),
  );

  const merged = dedupe(resultsByProvider.flat());
  const sourceFiltered = query.source
    ? merged.filter((item) => item.source.toLowerCase() === query.source?.toLowerCase())
    : merged;
  const sorted = sortScores(sourceFiltered).map(attachDownloadFallback);
  const response: SearchResponse = {
    items: sorted,
    page: query.page,
    pageSize: query.pageSize,
    total: sorted.length,
    hasMore: query.page * query.pageSize < sorted.length,
  };
  await setCache(cacheKey, response, 300);
  return response;
}

export async function getScoreDetail(id: string): Promise<ScoreItem | null> {
  const byProviders = await Promise.all(providers.map((provider) => provider.getDetail(id)));
  const found = byProviders.find(Boolean) ?? null;
  return found ? attachDownloadFallback(found) : null;
}

export function getProviderHealth() {
  return [...providerHealth.entries()].map(([providerId, status]) => ({
    providerId,
    status,
  }));
}
