import { z } from "zod";
import { prisma } from "@/server/db";
import { apiError, apiOk } from "@/server/api";
import { incMetric } from "@/server/metrics";
import { logEvent, withTiming } from "@/server/observability";
import { applyRateLimit, getClientIp, getRequestId } from "@/server/security";
import { searchScores } from "@/server/search";

const querySchema = z.object({
  q: z.string().min(1),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  source: z.string().optional(),
  freeOnly: z.boolean().default(false),
});

export async function GET(request: Request) {
  const requestId = getRequestId();
  const ip = getClientIp(request);
  const rl = applyRateLimit(`search:${ip}`, 120);
  if (!rl.allowed) return apiError("RATE_LIMITED", "Too many requests", 429);

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: searchParams.get("q")?.trim(),
    page: Number(searchParams.get("page") ?? "1"),
    pageSize: Number(searchParams.get("pageSize") ?? "20"),
    source: searchParams.get("source") ?? undefined,
    freeOnly: searchParams.get("freeOnly") === "true",
  });
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);

  const data = await withTiming("search", async () =>
    searchScores({
      q: parsed.data.q,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
      source: parsed.data.source,
      freeOnly: parsed.data.freeOnly,
    }),
  );
  try {
    if (process.env.DATABASE_URL) {
      await prisma.searchLog.create({
        data: {
          keyword: parsed.data.q,
          source: parsed.data.source,
          freeOnly: parsed.data.freeOnly,
          resultCnt: data.total,
        },
      });
    }
  } catch (error) {
    logEvent("warn", "searchlog.persist_failed", {
      reason: error instanceof Error ? error.message : "unknown",
    });
  }
  incMetric("search.success");
  logEvent("info", "search.completed", {
    requestId,
    q: parsed.data.q,
    total: data.total,
  });
  return apiOk(data);
}
