import type { ScoreItem } from "@/types/score";
import { getCache, setCache } from "./cache";
import { ensureGeneratedAsset } from "./generatedAssets";
import { logEvent } from "./observability";

type PreGenTask = {
  score: ScoreItem;
  profile: "hd" | "fast";
};

const queue: PreGenTask[] = [];
const inFlight = new Set<string>();
const maxConcurrency = Number(process.env.PREGEN_MAX_CONCURRENCY ?? "2");
let running = 0;

function taskKey(score: ScoreItem, profile: "hd" | "fast"): string {
  return `pregen:v1:${score.id}:${score.sourceSha ?? "nosha"}:${profile}`;
}

function shouldPreGenerate(score: ScoreItem): boolean {
  const isFree = score.price === 0 || score.license === "official_free";
  return isFree && score.generationStatus !== "blocked";
}

async function runOne(task: PreGenTask): Promise<void> {
  const key = taskKey(task.score, task.profile);
  try {
    await ensureGeneratedAsset(task.score, { profile: task.profile });
    await setCache(key, { ready: true }, 3600);
    logEvent("info", "pregen.completed", {
      scoreId: task.score.id,
      sourceSha: task.score.sourceSha ?? "nosha",
      profile: task.profile,
    });
  } catch (error) {
    await setCache(key, { ready: false }, 120);
    logEvent("warn", "pregen.failed", {
      scoreId: task.score.id,
      profile: task.profile,
      reason: error instanceof Error ? error.message : "unknown",
    });
  } finally {
    inFlight.delete(key);
  }
}

function pump(): void {
  while (running < maxConcurrency && queue.length > 0) {
    const next = queue.shift();
    if (!next) return;
    running += 1;
    void runOne(next).finally(() => {
      running -= 1;
      pump();
    });
  }
}

async function enqueue(score: ScoreItem, profile: "hd" | "fast"): Promise<void> {
  const key = taskKey(score, profile);
  if (inFlight.has(key)) return;
  const cached = await getCache<{ ready: boolean }>(key);
  if (cached?.ready) return;
  inFlight.add(key);
  queue.push({ score, profile });
}

export async function schedulePreGenerateForFreeItems(items: ScoreItem[]): Promise<void> {
  const candidates = items.filter(shouldPreGenerate).slice(0, 8);
  await Promise.all(
    candidates.flatMap((score) => [enqueue(score, "hd"), enqueue(score, "fast")]),
  );
  pump();
}
