import { prisma } from "./db";
import { logEvent } from "./observability";

type ClickEvent = {
  scoreId: string;
  source: string;
  action: "download" | "open_official" | "preview";
  timestamp: string;
};

const clickEvents: ClickEvent[] = [];

export async function recordClickEvent(event: ClickEvent): Promise<void> {
  clickEvents.push(event);
  if (clickEvents.length > 1000) {
    clickEvents.shift();
  }
  try {
    if (process.env.DATABASE_URL) {
      await prisma.clickEvent.create({
        data: {
          scoreId: event.scoreId,
          source: event.source,
          action: event.action,
        },
      });
    }
  } catch (error) {
    logEvent("warn", "telemetry.persist_failed", {
      reason: error instanceof Error ? error.message : "unknown",
    });
  }
}

export async function getRecentClickEvents(limit = 50): Promise<ClickEvent[]> {
  return clickEvents.slice(-limit).reverse();
}
