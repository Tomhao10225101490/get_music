import { searchScores } from "./search";

export type SuggestionKind = "title" | "artist" | "source";

export interface SuggestionItem {
  text: string;
  kind: SuggestionKind;
  score: number;
}

const fallbackSuggestions = [
  { text: "小星星", kind: "title" as const },
  { text: "茉莉花", kind: "title" as const },
  { text: "月亮代表我的心", kind: "title" as const },
  { text: "Beethoven", kind: "artist" as const },
  { text: "Mozart", kind: "artist" as const },
  { text: "MuseScore Official", kind: "source" as const },
  { text: "IMSLP", kind: "source" as const },
];

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

function includesChinese(value: string): boolean {
  return /[\p{Script=Han}]/u.test(value);
}

function calcSuggestionScore(candidate: string, query: string): number {
  const normalizedCandidate = normalizeText(candidate);
  const normalizedQuery = normalizeText(query);
  if (!normalizedCandidate || !normalizedQuery) return 0;

  let score = 0;
  if (normalizedCandidate === normalizedQuery) score += 220;
  if (normalizedCandidate.startsWith(normalizedQuery)) score += 140;
  if (normalizedCandidate.includes(normalizedQuery)) score += 80;

  const queryHasChinese = includesChinese(query);
  const candidateHasChinese = includesChinese(candidate);
  if (queryHasChinese && candidateHasChinese) score += 45;
  if (queryHasChinese && normalizedCandidate.startsWith(normalizedQuery)) score += 35;

  return score;
}

function pushCandidate(
  map: Map<string, SuggestionItem>,
  text: string,
  kind: SuggestionKind,
  query: string,
) {
  const cleanText = text.trim();
  if (!cleanText) return;
  const score = calcSuggestionScore(cleanText, query);
  if (score <= 0) return;

  const key = `${kind}:${cleanText.toLowerCase()}`;
  const prev = map.get(key);
  if (!prev || score > prev.score) {
    map.set(key, { text: cleanText, kind, score });
  }
}

export async function searchSuggestions(query: string, limit = 8): Promise<SuggestionItem[]> {
  const candidates = new Map<string, SuggestionItem>();

  for (const fallback of fallbackSuggestions) {
    pushCandidate(candidates, fallback.text, fallback.kind, query);
  }

  let resultItems: { title: string; artist: string; source: string }[] = [];
  try {
    // Suggestions should feel instant; fallback to local candidates if providers are slow.
    const result = await Promise.race([
      searchScores({
        q: query,
        page: 1,
        pageSize: 20,
        freeOnly: false,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 650)),
    ]);
    if (result) {
      resultItems = result.items;
    }
  } catch {
    resultItems = [];
  }

  for (const item of resultItems) {
    pushCandidate(candidates, item.title, "title", query);
    pushCandidate(candidates, item.artist, "artist", query);
    pushCandidate(candidates, item.source, "source", query);
  }

  return [...candidates.values()]
    .sort((a, b) => b.score - a.score || a.text.localeCompare(b.text, "zh-Hans-CN"))
    .slice(0, limit);
}
