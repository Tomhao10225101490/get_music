import type { ScoreItem, SearchQuery } from "@/types/score";
import { buildDirectProxyUrl, isLikelyDirectFileUrl } from "@/server/fileLinks";
import type { ScoreProvider } from "./types";

const GITHUB_API = "https://api.github.com";
const RAW_HOST = "raw.githubusercontent.com";

type GithubCodeSearchItem = {
  name: string;
  path: string;
  sha: string;
  html_url: string;
  repository?: {
    full_name?: string;
    default_branch?: string;
  };
};

function toRawUrl(repoFullName: string, branch: string, path: string) {
  return `https://${RAW_HOST}/${repoFullName}/${branch}/${path}`;
}

function toTitle(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Untitled";
}

function withDirectLinks(item: ScoreItem): ScoreItem {
  const previewSource = item.previewUrl || item.downloadUrl;
  const downloadSource = item.downloadUrl || item.previewUrl;
  const fileName = `${item.title}.${item.format === "musicxml" ? "musicxml" : "pdf"}`;
  const canDirectPreview = isLikelyDirectFileUrl(previewSource);
  const canDirectDownload = isLikelyDirectFileUrl(downloadSource);
  return {
    ...item,
    previewFileUrl:
      canDirectPreview && previewSource
        ? buildDirectProxyUrl({ mode: "view", fileName, sourceUrl: previewSource })
        : undefined,
    downloadFileUrl:
      canDirectDownload && downloadSource
        ? buildDirectProxyUrl({ mode: "download", fileName, sourceUrl: downloadSource })
        : undefined,
    downloadable: item.downloadable && canDirectDownload,
    canGenerateFrom:
      downloadSource?.toLowerCase().endsWith(".mxl") || downloadSource?.toLowerCase().endsWith(".xml")
        ? "musicxml"
        : "none",
  };
}

const fallbackItems: ScoreItem[] = [
  {
    id: "github-corpus-openscore-lieder-sample",
    title: "An die Musik",
    artist: "Franz Schubert",
    source: "GitHub Corpus",
    sourceScoreId: "OpenScore/Lieder",
    previewUrl: "https://github.com/OpenScore/Lieder",
    downloadUrl: "https://github.com/OpenScore/Lieder",
    officialPageUrl: "https://github.com/OpenScore/Lieder",
    format: "musicxml",
    quality: "hd",
    price: 0,
    currency: "USD",
    license: "public_domain",
    downloadable: false,
    copyrightNotice: "GitHub corpus entry, license should follow repository declaration.",
    rightsScope: "Repository-declared license only",
    territory: ["GLOBAL"],
    usageConstraints: ["Verify repository-level and score-level license before redistribution"],
    providerHealth: "degraded",
    sourceSha: "fallback",
    updatedAt: new Date().toISOString(),
  },
];

async function searchGithubMusicXml(query: string, pageSize: number): Promise<ScoreItem[]> {
  const q = `${query} extension:musicxml repo:OpenScore/Lieder`;
  const url = new URL(`${GITHUB_API}/search/code`);
  url.searchParams.set("q", q);
  url.searchParams.set("per_page", String(Math.min(pageSize, 10)));
  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/vnd.github+json",
      ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GitHub status ${response.status}`);
  const payload = (await response.json()) as { items?: GithubCodeSearchItem[] };
  const items = payload.items ?? [];
  return items.map((item, idx) => {
    const repo = item.repository?.full_name ?? "OpenScore/Lieder";
    const branch = item.repository?.default_branch ?? "main";
    const rawUrl = toRawUrl(repo, branch, item.path);
    const title = toTitle(item.name);
    const isMusicXml = rawUrl.toLowerCase().endsWith(".musicxml") || rawUrl.toLowerCase().endsWith(".xml");
    return withDirectLinks({
      id: `github-corpus-${encodeURIComponent(item.sha)}-${idx}`,
      title,
      artist: "Unknown",
      source: "GitHub Corpus",
      sourceScoreId: `${repo}:${item.path}`,
      previewUrl: rawUrl,
      downloadUrl: rawUrl,
      officialPageUrl: item.html_url,
      format: isMusicXml ? "musicxml" : "mixed",
      quality: "hd",
      price: 0,
      currency: "USD",
      license: "public_domain",
      downloadable: true,
      copyrightNotice: "License follows repository declaration, verify before redistribution.",
      rightsScope: "Repository-declared license only",
      territory: ["GLOBAL"],
      usageConstraints: ["May include mixed rights, audit before commercial use"],
      providerHealth: "healthy",
      sourceSha: item.sha,
      updatedAt: new Date().toISOString(),
    });
  });
}

export const githubCorpusProvider: ScoreProvider = {
  id: "github-corpus-provider",
  displayName: "GitHub Corpus",
  supportsDownload: true,
  timeoutMs: 6000,
  priority: 35,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    try {
      const rows = await searchGithubMusicXml(query.q, query.pageSize);
      const freeFiltered = query.freeOnly ? rows.filter((item) => item.price === 0) : rows;
      return freeFiltered;
    } catch {
      return fallbackItems
        .filter((item) => item.title.toLowerCase().includes(query.q.toLowerCase()) || query.q.length < 2)
        .map((item) => withDirectLinks(item));
    }
  },
  async getDetail(id: string): Promise<ScoreItem | null> {
    const hit = fallbackItems.find((row) => row.id === id) ?? null;
    return hit ? withDirectLinks(hit) : null;
  },
};
