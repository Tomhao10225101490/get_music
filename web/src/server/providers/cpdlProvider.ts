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

function toItems(payload: unknown): ScoreItem[] {
  const now = new Date().toISOString();
  if (!Array.isArray(payload) || payload.length < 4) return [];
  const titles = Array.isArray(payload[1]) ? payload[1] : [];
  const descriptions = Array.isArray(payload[2]) ? payload[2] : [];
  const urls = Array.isArray(payload[3]) ? payload[3] : [];

  return titles.reduce<ScoreItem[]>((acc, title, index) => {
    if (typeof title !== "string" || !title.trim()) return acc;
    const url = typeof urls[index] === "string" ? urls[index] : "https://cpdl.org/wiki/";
    const desc = typeof descriptions[index] === "string" ? descriptions[index] : "";
    acc.push(withDirectLinks({
      id: `cpdl-${encodeURIComponent(title)}-${index}`,
      title,
      artist: desc || "Unknown",
      source: "CPDL",
      sourceScoreId: `cpdl-${index}`,
      previewUrl: url,
      downloadUrl: url,
      officialPageUrl: url,
      format: "pdf",
      quality: "hd",
      price: 0,
      currency: "USD",
      license: "public_domain",
      downloadable: true,
      copyrightNotice: "ChoralWiki/CPDL public-domain or licensed content per source terms.",
      rightsScope: "Public-domain or source-authorized use",
      territory: ["GLOBAL"],
      usageConstraints: ["Follow CPDL attribution and site terms"],
      providerHealth: "healthy",
      updatedAt: now,
    }));
    return acc;
  }, []);
}

const fallbackItems: ScoreItem[] = [
  {
    id: "cpdl-fallback-ave-verum",
    title: "Ave Verum Corpus, K.618",
    artist: "W.A. Mozart",
    source: "CPDL",
    sourceScoreId: "cpdl-fallback-1",
    previewUrl: "https://cpdl.org/wiki/",
    downloadUrl: "https://cpdl.org/wiki/",
    officialPageUrl: "https://cpdl.org/wiki/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "CPDL public-domain or licensed content per source terms.",
    rightsScope: "Public-domain or source-authorized use",
    territory: ["GLOBAL"],
    usageConstraints: ["Follow CPDL attribution and site terms"],
    providerHealth: "degraded",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "cpdl-fallback-hallelujah",
    title: "Hallelujah Chorus",
    artist: "G.F. Handel",
    source: "CPDL",
    sourceScoreId: "cpdl-fallback-2",
    previewUrl: "https://cpdl.org/wiki/",
    downloadUrl: "https://cpdl.org/wiki/",
    officialPageUrl: "https://cpdl.org/wiki/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "CPDL public-domain or licensed content per source terms.",
    rightsScope: "Public-domain or source-authorized use",
    territory: ["GLOBAL"],
    usageConstraints: ["Follow CPDL attribution and site terms"],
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

export const cpdlProvider: ScoreProvider = {
  id: "cpdl-provider",
  displayName: "CPDL",
  supportsDownload: true,
  timeoutMs: 7000,
  priority: 30,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    const url = new URL("https://www.cpdl.org/wiki/api.php");
    url.searchParams.set("action", "opensearch");
    url.searchParams.set("search", query.q);
    url.searchParams.set("limit", String(Math.min(query.pageSize, 20)));
    url.searchParams.set("namespace", "0");
    url.searchParams.set("format", "json");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(url.toString(), { signal: controller.signal });
      if (!response.ok) throw new Error(`CPDL status ${response.status}`);
      const payload = (await response.json()) as unknown;
      return toItems(payload);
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
