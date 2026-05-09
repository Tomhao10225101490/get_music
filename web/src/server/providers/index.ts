import type { ScoreProvider } from "./types";
import { openScoreProvider } from "./openScoreProvider";
import { imslpProvider } from "./imslpProvider";
import { cpdlProvider } from "./cpdlProvider";
import { mutopiaProvider } from "./mutopiaProvider";
import { officialProvider } from "./officialProvider";
import { githubCorpusProvider } from "./githubCorpusProvider";
import { overseasArchiveProvider } from "./overseasArchiveProvider";
import { pythonCrawlerProvider } from "./pythonCrawlerProvider";

export const providers: ScoreProvider[] = [
  openScoreProvider,
  pythonCrawlerProvider,
  imslpProvider,
  cpdlProvider,
  githubCorpusProvider,
  overseasArchiveProvider,
  mutopiaProvider,
  officialProvider,
];
