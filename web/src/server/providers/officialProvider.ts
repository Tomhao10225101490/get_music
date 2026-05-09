import type { ScoreItem, SearchQuery } from "@/types/score";
import { prisma } from "@/server/db";
import { buildDirectProxyUrl, isLikelyDirectFileUrl } from "@/server/fileLinks";
import type { ScoreProvider } from "./types";

const seedData: ScoreItem[] = [
  {
    id: "official-musescore-canon-piano",
    title: "Canon in D",
    artist: "Johann Pachelbel",
    source: "MuseScore Official",
    sourceScoreId: "ms-10001",
    previewUrl: "https://musescore.com/hub/piano/scores/351",
    downloadUrl: "https://musescore.com/hub/piano/scores/351",
    officialPageUrl: "https://musescore.com/hub/piano/scores/351",
    imageUrl: "https://musescore.com/static/images/opengraph-default.png",
    format: "pdf",
    pages: 4,
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "official_free",
    downloadable: true,
    copyrightNotice: "Licensed by MuseScore uploader terms and platform policy.",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-sheetplus-river-flows",
    title: "River Flows in You",
    artist: "Yiruma",
    source: "Sheet Music Plus",
    sourceScoreId: "smp-88002",
    previewUrl: "https://www.sheetmusicplus.com",
    officialPageUrl: "https://www.sheetmusicplus.com",
    imageUrl:
      "https://cdn.sheetmusicplus.com/product-images/large/22024780.jpg",
    format: "pdf",
    pages: 6,
    quality: "hd",
    price: 4.99,
    currency: "USD",
    license: "official_paid",
    downloadable: false,
    copyrightNotice: "Copyright owned by publisher; purchase required.",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-imslp-fur-elise",
    title: "Fur Elise",
    artist: "Ludwig van Beethoven",
    source: "IMSLP",
    sourceScoreId: "imslp-7721",
    previewUrl: "https://imslp.org/wiki/F%C3%BCr_Elise%2C_WoO_59_(Beethoven%2C_Ludwig_van)",
    downloadUrl:
      "https://imslp.org/wiki/F%C3%BCr_Elise%2C_WoO_59_(Beethoven%2C_Ludwig_van)",
    officialPageUrl:
      "https://imslp.org/wiki/F%C3%BCr_Elise%2C_WoO_59_(Beethoven%2C_Ludwig_van)",
    imageUrl: "https://imslp.org/images/imslp-logo.svg",
    format: "pdf",
    pages: 3,
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice:
      "Public-domain edition availability varies by country and region.",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-cn-twinkle",
    title: "小星星",
    artist: "传统儿歌",
    source: "中国曲谱网",
    sourceScoreId: "cn-20001",
    previewUrl: "https://www.qupu123.com/",
    downloadUrl: "https://www.qupu123.com/",
    officialPageUrl: "https://www.qupu123.com/",
    format: "pdf",
    pages: 2,
    quality: "hd",
    price: 0,
    currency: "CNY",
    license: "official_free",
    downloadable: true,
    copyrightNotice: "来源平台授权展示，具体使用请遵循原站条款。",
    rightsScope: "个人练习",
    territory: ["CN", "HK", "MO"],
    usageConstraints: ["禁止二次商用分发"],
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-cn-happy-birthday",
    title: "生日快乐",
    artist: "传统曲目",
    source: "虫虫钢琴",
    sourceScoreId: "cn-20002",
    previewUrl: "https://www.gangqinpu.com/",
    officialPageUrl: "https://www.gangqinpu.com/",
    format: "pdf",
    pages: 2,
    quality: "hd",
    price: 0,
    currency: "CNY",
    license: "official_free",
    downloadable: false,
    copyrightNotice: "需遵守来源站点版权与下载规则。",
    rightsScope: "个人练习",
    territory: ["CN"],
    usageConstraints: ["不可商用", "不可去除来源标注"],
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-cn-two-tigers",
    title: "两只老虎",
    artist: "传统儿歌",
    source: "人人钢琴网",
    sourceScoreId: "cn-20003",
    previewUrl: "https://www.everyonepiano.cn/",
    downloadUrl: "https://www.everyonepiano.cn/",
    officialPageUrl: "https://www.everyonepiano.cn/",
    format: "mixed",
    pages: 3,
    quality: "hd",
    price: 0,
    currency: "CNY",
    license: "official_free",
    downloadable: true,
    copyrightNotice: "官方来源，仅供授权范围内使用。",
    rightsScope: "教学与个人练习",
    territory: ["CN"],
    usageConstraints: ["禁止商用转载"],
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-cn-jasmine",
    title: "茉莉花",
    artist: "江苏民歌",
    source: "MuseScore Official",
    sourceScoreId: "cn-20004",
    previewUrl: "https://musescore.com/",
    downloadUrl: "https://musescore.com/",
    officialPageUrl: "https://musescore.com/",
    format: "pdf",
    pages: 4,
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "official_free",
    downloadable: true,
    copyrightNotice: "以来源站点与上传者授权说明为准。",
    rightsScope: "个人练习",
    territory: ["GLOBAL"],
    usageConstraints: ["遵循平台条款"],
    updatedAt: new Date().toISOString(),
  },
  {
    id: "official-cn-yue-liang-dai-biao",
    title: "月亮代表我的心",
    artist: "翁清溪",
    source: "Sheet Music Plus",
    sourceScoreId: "cn-20005",
    previewUrl: "https://www.sheetmusicplus.com",
    officialPageUrl: "https://www.sheetmusicplus.com",
    format: "pdf",
    pages: 5,
    quality: "hd",
    price: 3.99,
    currency: "USD",
    license: "official_paid",
    downloadable: false,
    copyrightNotice: "版权受保护，需在官方站购买后下载。",
    rightsScope: "个人购买许可",
    territory: ["GLOBAL"],
    usageConstraints: ["禁止公开分发"],
    updatedAt: new Date().toISOString(),
  },
];

const aliases: Record<string, string[]> = {
  "小星星": ["twinkle twinkle", "twinkle", "star"],
  "twinkle twinkle little star": ["小星星"],
  "生日快乐": ["happy birthday"],
  "happy birthday": ["生日快乐"],
  "两只老虎": ["frere jacques"],
  "茉莉花": ["jasmine flower", "mo li hua"],
  "月亮代表我的心": ["the moon represents my heart"],
};

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

function containsKeyword(value: string, keyword: string): boolean {
  return normalizeText(value).includes(normalizeText(keyword));
}

function matchesWithAliases(item: ScoreItem, keyword: string): boolean {
  const fields = [item.title, item.artist, item.source, item.arranger ?? ""];
  if (fields.some((field) => containsKeyword(field, keyword))) return true;
  const related = aliases[keyword.toLowerCase()] ?? aliases[keyword] ?? [];
  return related.some((alt) => fields.some((field) => containsKeyword(field, alt)));
}

function withDirectFileLinks(item: ScoreItem): ScoreItem {
  const previewSource = item.previewUrl || item.downloadUrl;
  const downloadSource = item.downloadUrl || item.previewUrl;
  const fileName = `${item.title}.pdf`;
  const canDirectPreview = isLikelyDirectFileUrl(previewSource);
  const canDirectDownload = isLikelyDirectFileUrl(downloadSource);
  return {
    ...item,
    previewFileUrl: canDirectPreview && previewSource
      ? buildDirectProxyUrl({
          mode: "view",
          fileName,
          sourceUrl: previewSource,
        })
      : undefined,
    downloadFileUrl: canDirectDownload && downloadSource
      ? buildDirectProxyUrl({
          mode: "download",
          fileName,
          sourceUrl: downloadSource,
        })
      : undefined,
    downloadable: item.downloadable && canDirectDownload,
  };
}

export const officialProvider: ScoreProvider = {
  id: "official-provider",
  displayName: "Official Provider",
  supportsDownload: true,
  timeoutMs: 6000,
  priority: 100,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    const config =
      process.env.DATABASE_URL
        ? await prisma.providerConfig.findUnique({
            where: { providerId: this.id },
          })
        : null;
    if (config?.enabled === false) return [];
    const apiBase = config?.baseUrl?.trim() || process.env.OFFICIAL_PROVIDER_API_BASE?.trim();
    const apiKey = config?.apiKey?.trim() || process.env.OFFICIAL_PROVIDER_API_KEY?.trim();
    if (apiBase) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        const url = new URL("/search", apiBase);
        url.searchParams.set("q", query.q);
        url.searchParams.set("page", String(query.page));
        url.searchParams.set("pageSize", String(query.pageSize));
        if (query.source) url.searchParams.set("source", query.source);
        if (query.freeOnly) url.searchParams.set("freeOnly", "true");

        const response = await fetch(url.toString(), {
          signal: controller.signal,
          headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
        });
        clearTimeout(timer);
        if (response.ok) {
          const data = (await response.json()) as { items?: ScoreItem[] };
          return (data.items ?? []).map((item) =>
            withDirectFileLinks({
              ...item,
              providerHealth: "healthy",
            }),
          );
        }
      } catch {
        // fallback to internal seed data for continuity if upstream is unavailable
      }
    }
    const filtered = seedData
      .filter((item) => {
        const matchesQ = matchesWithAliases(item, query.q);
        const matchesSource = query.source ? item.source === query.source : true;
        const matchesFree = query.freeOnly ? item.price === 0 : true;
        return matchesQ && matchesSource && matchesFree;
      })
      .map((item) =>
        withDirectFileLinks({ ...item, providerHealth: "degraded" as const }),
      );
    return filtered.slice((query.page - 1) * query.pageSize, query.page * query.pageSize);
  },
  async getDetail(id: string): Promise<ScoreItem | null> {
    return seedData.find((item) => item.id === id) ?? null;
  },
};
