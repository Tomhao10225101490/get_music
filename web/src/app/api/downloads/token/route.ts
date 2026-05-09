import { z } from "zod";
import { apiError, apiOk } from "@/server/api";
import { prisma } from "@/server/db";
import { getScoreDetail } from "@/server/search";
import { issueDownloadToken } from "@/server/orders";
import { applyRateLimit, getClientIp, requireUserId } from "@/server/security";

const schema = z.object({
  scoreId: z.string().min(2),
});

export async function POST(request: Request) {
  const userId = requireUserId(request);
  if (!userId) return apiError("UNAUTHORIZED", "Missing x-user-id header", 401);
  const limit = applyRateLimit(`download-token:${getClientIp(request)}:${userId}`, 80);
  if (!limit.allowed) return apiError("RATE_LIMITED", "Too many requests", 429);

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);

  const entitlement = await prisma.entitlement.findFirst({
    where: { userId, scoreId: parsed.data.scoreId },
  });
  if (!entitlement) return apiError("FORBIDDEN", "No entitlement for this score", 403);

  const detail = await getScoreDetail(parsed.data.scoreId);
  if (!detail) return apiError("NOT_FOUND", "Score not found", 404);
  const targetUrl = detail.downloadUrl ?? detail.officialPageUrl;
  const token = await issueDownloadToken({ userId, scoreId: detail.id, targetUrl });
  return apiOk({ token, expiresIn: 300 });
}
