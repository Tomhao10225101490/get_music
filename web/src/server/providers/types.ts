import type { ScoreItem, SearchQuery } from "@/types/score";

export interface ScoreProvider {
  id: string;
  displayName: string;
  supportsDownload: boolean;
  timeoutMs: number;
  priority: number;
  search(query: SearchQuery): Promise<ScoreItem[]>;
  getDetail(id: string): Promise<ScoreItem | null>;
}
