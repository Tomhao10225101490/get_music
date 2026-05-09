export type LicenseType = "official_paid" | "official_free" | "public_domain";

export interface ScoreItem {
  id: string;
  title: string;
  artist: string;
  arranger?: string;
  source: string;
  sourceScoreId: string;
  previewUrl?: string;
  downloadUrl?: string;
  officialPageUrl: string;
  imageUrl?: string;
  format: "pdf" | "midi" | "musicxml" | "mixed";
  pages?: number;
  quality: "hd" | "standard";
  price: number;
  currency: "CNY" | "USD";
  license: LicenseType;
  downloadable: boolean;
  copyrightNotice: string;
  updatedAt: string;
  rightsScope?: string;
  territory?: string[];
  usageConstraints?: string[];
  licenseExpiresAt?: string | null;
  providerHealth?: "healthy" | "degraded" | "down";
  assetId?: string;
  previewFileUrl?: string;
  downloadFileUrl?: string;
  hasMusicXml?: boolean;
  sourceSha?: string;
  canGenerateFrom?: "musicxml" | "mxl" | "none";
  reviewStatus?: "approved" | "pending_manual_review";
  reviewReason?: string;
  eligibilityStatus?: "allowed" | "blocked";
  eligibilityReason?: string;
  generationStatus?: "ready" | "on_demand" | "blocked" | "failed";
}

export interface SearchQuery {
  q: string;
  page: number;
  pageSize: number;
  source?: string;
  freeOnly?: boolean;
}

export interface SearchResponse {
  items: ScoreItem[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}
