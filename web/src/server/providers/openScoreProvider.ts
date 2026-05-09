import type { ScoreItem, SearchQuery } from "@/types/score";
import { getOpenScoreScoreById, searchOpenScoreScores } from "@/server/openscore";
import type { ScoreProvider } from "./types";

export const openScoreProvider: ScoreProvider = {
  id: "openscore-provider",
  displayName: "OpenScore Lieder",
  supportsDownload: true,
  timeoutMs: 4000,
  priority: 10,
  async search(query: SearchQuery): Promise<ScoreItem[]> {
    if (!process.env.DATABASE_URL) return [];
    return searchOpenScoreScores(query);
  },
  async getDetail(id: string): Promise<ScoreItem | null> {
    if (!process.env.DATABASE_URL) return null;
    return getOpenScoreScoreById(id);
  },
};
