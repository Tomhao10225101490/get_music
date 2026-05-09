import type { ScoreItem, SearchQuery } from "@/types/score";
import { buildDirectProxyUrl, isLikelyDirectFileUrl } from "@/server/fileLinks";
import type { ScoreProvider } from "./types";

function withDirectLinks(item: ScoreItem): ScoreItem {
  const previewSource = item.previewUrl || item.downloadUrl;
  const downloadSource = item.downloadUrl || item.previewUrl;
  const fileName = `${item.title}.pdf`;
  const canDirectPreview = isLikelyDirectFileUrl(previewSource);
  const canDirectDownload = isLikelyDirectFileUrl(downloadSource);
  return {
    ...item,
    previewFileUrl: canDirectPreview && previewSource
      ? buildDirectProxyUrl({ mode: "view", fileName, sourceUrl: previewSource })
      : undefined,
    downloadFileUrl: canDirectDownload && downloadSource
      ? buildDirectProxyUrl({ mode: "download", fileName, sourceUrl: downloadSource })
      : undefined,
    downloadable: item.downloadable && canDirectDownload,
  };
}

function toItems(query: string, payload: unknown): ScoreItem[] {
  const now = new Date().toISOString();
  if (!Array.isArray(payload) || payload.length < 4) return [];
  const titles = Array.isArray(payload[1]) ? payload[1] : [];
  const descriptions = Array.isArray(payload[2]) ? payload[2] : [];
  const urls = Array.isArray(payload[3]) ? payload[3] : [];

  return titles
    .reduce<ScoreItem[]>((acc, title, index) => {
      if (typeof title !== "string" || !title.trim()) return acc;
      const url = typeof urls[index] === "string" ? urls[index] : "https://imslp.org/";
      const desc = typeof descriptions[index] === "string" ? descriptions[index] : "";
      acc.push(withDirectLinks({
        id: `imslp-${encodeURIComponent(title)}-${index}`,
        title,
        artist: desc || "Unknown",
        source: "IMSLP",
        sourceScoreId: `imslp-${index}`,
        previewUrl: url,
        downloadUrl: url,
        officialPageUrl: url,
        format: "pdf",
        quality: "hd",
        price: 0,
        currency: "USD",
        license: "public_domain",
        downloadable: true,
        copyrightNotice:
          "Public-domain availability may vary by country/region. Follow IMSLP terms.",
        rightsScope: "Public-domain or source-authorized use",
        territory: ["GLOBAL"],
        usageConstraints: ["Respect source-site usage rules"],
        providerHealth: "healthy",
        updatedAt: now,
      }));
      return acc;
    }, [])
    .filter((item) => item.title.toLowerCase().includes(query.toLowerCase()) || query.length < 2);
}

const fallbackItems: ScoreItem[] = [
  {
    id: "imslp-fallback-moonlight-sonata",
    title: "Piano Sonata No.14 (Moonlight)",
    artist: "Ludwig van Beethoven",
    source: "IMSLP",
    sourceScoreId: "imslp-fallback-1",
    previewUrl: "https://imslp.org/",
    downloadUrl: "https://imslp.org/",
    officialPageUrl: "https://imslp.org/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "Public-domain availability may vary by country/region.",
    rightsScope: "Public-domain or source-authorized use",
    territory: ["GLOBAL"],
    usageConstraints: ["Respect source-site usage rules"],
    providerHealth: "degraded",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "imslp-fallback-clair-de-lune",
    title: "Clair de Lune",
    artist: "Claude Debussy",
    source: "IMSLP",
    sourceScoreId: "imslp-fallback-2",
    previewUrl: "https://imslp.org/",
    downloadUrl: "https://imslp.org/",
    officialPageUrl: "https://imslp.org/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "Public-domain availability may vary by country/region.",
    rightsScope: "Public-domain or source-authorized use",
    territory: ["GLOBAL"],
    usageConstraints: ["Respect source-site usage rules"],
    providerHealth: "degraded",
    updatedAt: new Date().toISOString(),
  },
];

function fallbackSearch(query: SearchQuery): ScoreItem[] {
  return fallbackItems
    .filter(
    (item) =>
      item.title.toLowerCase().includes(query.q.toLowerCase()) ||
      item.artist.toLowerCase().includes(query.q.toLowerCase()) ||
      query.q.length <= 1,
    )
    .map(withDirectLinks);
}

export const imslpProvider: ScoreProvider = {
  id: "imslp-provider",
  displayName: "IMSLP",
  supportsDownload: true,
  timeoutMs: 7000,
  priority: 20,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    const url = new URL("https://imslp.org/w/api.php");
    url.searchParams.set("action", "opensearch");
    url.searchParams.set("search", query.q);
    url.searchParams.set("limit", String(Math.min(query.pageSize, 20)));
    url.searchParams.set("namespace", "0");
    url.searchParams.set("format", "json");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(url.toString(), { signal: controller.signal });
      if (!response.ok) throw new Error(`IMSLP status ${response.status}`);
      const payload = (await response.json()) as unknown;
      const items = toItems(query.q, payload);
      const filteredByFree = query.freeOnly ? items.filter((item) => item.price === 0) : items;
      return filteredByFree;
    } catch {
      return fallbackSearch(query);
    } finally {
      clearTimeout(timer);
    }
  },
  async getDetail(): Promise<ScoreItem | null> {
    return null;
  },
};
