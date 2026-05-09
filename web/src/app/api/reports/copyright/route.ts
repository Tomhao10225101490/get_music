import { z } from "zod";
import { apiError, apiOk } from "@/server/api";
import { prisma } from "@/server/db";
import { applyRateLimit, getClientIp } from "@/server/security";

const reportSchema = z.object({
  reporterEmail: z.string().email(),
  scoreId: z.string().min(2),
  reason: z.string().min(10),
  evidenceUrl: z.string().url().optional(),
});

export async function POST(request: Request) {
  const limit = applyRateLimit(`copyright:${getClientIp(request)}`, 20);
  if (!limit.allowed) return apiError("RATE_LIMITED", "Too many requests", 429);

  const parsed = reportSchema.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);
  const report = await prisma.copyrightReport.create({ data: parsed.data });
  return apiOk(report, 201);
}
