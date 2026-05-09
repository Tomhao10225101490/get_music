import fs from "node:fs/promises";
import path from "node:path";
import type { ScoreItem, SearchQuery } from "@/types/score";
import { buildDirectProxyUrl, isLikelyDirectFileUrl } from "@/server/fileLinks";
import type { ScoreProvider } from "./types";

type CrawlerPayload = {
  items?: ScoreItem[];
};

const dataPath = path.join(process.cwd(), "data", "crawler_scores.json");

const localSeed: ScoreItem[] = [
  {
    id: "python-local-seed-twinkle",
    title: "Twinkle Twinkle Little Star",
    artist: "Traditional",
    source: "Python Crawler Seed",
    sourceScoreId: "local-twinkle",
    previewUrl: "/crawler-seeds/twinkle-twinkle.musicxml",
    downloadUrl: "/crawler-seeds/twinkle-twinkle.musicxml",
    officialPageUrl: "/crawler-seeds/twinkle-twinkle.musicxml",
    format: "musicxml",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "Public-domain melody with a local MusicXML seed for reliable smoke tests.",
    rightsScope: "Public domain melody / local MusicXML seed",
    territory: ["GLOBAL"],
    usageConstraints: ["Safe fallback item for development and smoke tests"],
    providerHealth: "healthy",
    updatedAt: new Date().toISOString(),
    hasMusicXml: true,
    canGenerateFrom: "musicxml",
  },
];

function isLocalPublicFile(value?: string): value is string {
  return Boolean(value?.startsWith("/") && /\.(pdf|musicxml|xml|mxl|mid|midi)(?:$|[?#])/i.test(value));
}

function directFileLink(source: string | undefined, mode: "view" | "download", fileName: string) {
  if (!source) return undefined;
  if (isLocalPublicFile(source)) return source;
  if (!isLikelyDirectFileUrl(source)) return undefined;
  return buildDirectProxyUrl({ mode, fileName, sourceUrl: source });
}

function extensionFor(item: ScoreItem) {
  if (item.format === "musicxml") return "musicxml";
  if (item.format === "midi") return "mid";
  return "pdf";
}

function withDownloadLinks(item: ScoreItem): ScoreItem {
  const previewSource = item.previewUrl || item.downloadUrl;
  const downloadSource = item.downloadUrl || item.previewUrl;
  const fileName = `${item.title}.${extensionFor(item)}`;
  const previewFileUrl = directFileLink(previewSource, "view", fileName);
  const downloadFileUrl = directFileLink(downloadSource, "download", fileName);
  return {
    ...item,
    previewFileUrl,
    downloadFileUrl,
    downloadable: Boolean(item.downloadable && downloadFileUrl),
    hasMusicXml:
      item.hasMusicXml ||
      Boolean((downloadSource || previewSource)?.toLowerCase().match(/\.(musicxml|xml|mxl)(?:$|[?#])/)),
    canGenerateFrom:
      item.canGenerateFrom ??
      ((downloadSource || previewSource)?.toLowerCase().match(/\.(musicxml|xml|mxl)(?:$|[?#])/)
        ? "musicxml"
        : "none"),
  };
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

function matches(item: ScoreItem, query: SearchQuery) {
  const needle = normalize(query.q);
  const haystack = normalize(`${item.title} ${item.artist} ${item.source}`);
  const matchesText = needle.length <= 1 || haystack.includes(needle);
  const matchesFree = query.freeOnly ? item.price === 0 : true;
  return matchesText && matchesFree;
}

async function loadCrawlerItems(): Promise<ScoreItem[]> {
  try {
    const raw = await fs.readFile(dataPath, "utf-8");
    const payload = JSON.parse(raw) as CrawlerPayload;
    return Array.isArray(payload.items) && payload.items.length ? payload.items : localSeed;
  } catch {
    return localSeed;
  }
}

export const pythonCrawlerProvider: ScoreProvider = {
  id: "python-crawler-provider",
  displayName: "Python Crawler",
  supportsDownload: true,
  timeoutMs: 3000,
  priority: 12,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    const items = await loadCrawlerItems();
    return items
      .filter((item) => matches(item, query))
      .slice((query.page - 1) * query.pageSize, query.page * query.pageSize)
      .map(withDownloadLinks);
  },
  async getDetail(id: string): Promise<ScoreItem | null> {
    const items = await loadCrawlerItems();
    const hit = items.find((item) => item.id === id) ?? null;
    return hit ? withDownloadLinks(hit) : null;
  },
};
