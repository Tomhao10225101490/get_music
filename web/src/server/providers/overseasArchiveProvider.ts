import type { ScoreItem, SearchQuery } from "@/types/score";
import type { ScoreProvider } from "./types";

const legalItems: ScoreItem[] = [
  {
    id: "overseas-musopen-chopin-op9no2",
    title: "Nocturne Op.9 No.2",
    artist: "Frederic Chopin",
    source: "Musopen Archive",
    sourceScoreId: "musopen-op9no2",
    officialPageUrl: "https://musopen.org/",
    previewUrl: "https://musopen.org/",
    downloadUrl: "https://musopen.org/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: false,
    copyrightNotice: "Public-domain archive entry, follow source-site terms.",
    rightsScope: "Public domain",
    territory: ["GLOBAL"],
    usageConstraints: ["Verify jurisdiction-specific public-domain status"],
    updatedAt: new Date().toISOString(),
    providerHealth: "degraded",
    reviewStatus: "approved",
  },
  {
    id: "overseas-8notes-greensleeves",
    title: "Greensleeves",
    artist: "Traditional",
    source: "8notes Archive",
    sourceScoreId: "8notes-greensleeves",
    officialPageUrl: "https://www.8notes.com/",
    previewUrl: "https://www.8notes.com/",
    downloadUrl: "https://www.8notes.com/",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "official_free",
    downloadable: false,
    copyrightNotice: "Free archive entry, redistribution depends on source terms.",
    rightsScope: "Personal practice only",
    territory: ["GLOBAL"],
    usageConstraints: ["No unauthorized redistribution"],
    updatedAt: new Date().toISOString(),
    providerHealth: "degraded",
    reviewStatus: "approved",
  },
];

const pendingReviewItems: ScoreItem[] = [
  {
    id: "review-queue-overseas-canon-mirror",
    title: "Canon in D (community mirror)",
    artist: "Johann Pachelbel",
    source: "Overseas Community Mirror",
    sourceScoreId: "community-canon-1",
    officialPageUrl: "https://example.com/review-required",
    format: "pdf",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "official_free",
    downloadable: false,
    copyrightNotice: "Source legality unclear; manual review required before any distribution.",
    rightsScope: "Pending legal review",
    territory: ["GLOBAL"],
    usageConstraints: ["Blocked until reviewer approval"],
    updatedAt: new Date().toISOString(),
    providerHealth: "degraded",
    reviewStatus: "pending_manual_review",
    reviewReason: "来源版权声明不完整，需人工审核",
  },
];

function matches(item: ScoreItem, q: string): boolean {
  const text = `${item.title} ${item.artist} ${item.source}`.toLowerCase();
  return text.includes(q.toLowerCase()) || q.length <= 1;
}

export const overseasArchiveProvider: ScoreProvider = {
  id: "overseas-archive-provider",
  displayName: "Overseas Archives",
  supportsDownload: true,
  timeoutMs: 5000,
  priority: 45,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    const items = [...legalItems, ...pendingReviewItems]
      .filter((item) => matches(item, query.q))
      .filter((item) => (query.freeOnly ? item.price === 0 : true));
    return items;
  },
  async getDetail(id: string): Promise<ScoreItem | null> {
    return [...legalItems, ...pendingReviewItems].find((item) => item.id === id) ?? null;
  },
};
