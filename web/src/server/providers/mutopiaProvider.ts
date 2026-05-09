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

const mutopiaSeed: ScoreItem[] = [
  {
    id: "mutopia-bach-minuet-g",
    title: "Minuet in G major, BWV Anh.114",
    artist: "J.S. Bach",
    source: "Mutopia",
    sourceScoreId: "mutopia-001",
    previewUrl: "https://www.mutopiaproject.org/",
    downloadUrl: "https://www.mutopiaproject.org/",
    officialPageUrl: "https://www.mutopiaproject.org/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "Mutopia provides works under CC/Public Domain terms.",
    rightsScope: "CC/Public-domain based usage",
    territory: ["GLOBAL"],
    usageConstraints: ["Attribution may be required by specific score license"],
    updatedAt: new Date().toISOString(),
  },
  {
    id: "mutopia-mozart-k545",
    title: "Sonata in C major, K.545",
    artist: "W.A. Mozart",
    source: "Mutopia",
    sourceScoreId: "mutopia-002",
    previewUrl: "https://www.mutopiaproject.org/",
    downloadUrl: "https://www.mutopiaproject.org/",
    officialPageUrl: "https://www.mutopiaproject.org/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: true,
    copyrightNotice: "Mutopia provides works under CC/Public Domain terms.",
    rightsScope: "CC/Public-domain based usage",
    territory: ["GLOBAL"],
    usageConstraints: ["Attribution may be required by specific score license"],
    updatedAt: new Date().toISOString(),
  },
];

function containsText(value: string, q: string) {
  return value.toLowerCase().includes(q.toLowerCase());
}

export const mutopiaProvider: ScoreProvider = {
  id: "mutopia-provider",
  displayName: "Mutopia",
  supportsDownload: true,
  timeoutMs: 4000,
  priority: 40,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    return mutopiaSeed
      .filter((item) => containsText(item.title, query.q) || containsText(item.artist, query.q))
      .filter((item) => (query.freeOnly ? item.price === 0 : true))
      .map((item) => withDirectLinks({ ...item, providerHealth: "degraded" as const }));
  },
  async getDetail(id: string): Promise<ScoreItem | null> {
    const row = mutopiaSeed.find((item) => item.id === id) ?? null;
    return row ? withDirectLinks(row) : null;
  },
};
