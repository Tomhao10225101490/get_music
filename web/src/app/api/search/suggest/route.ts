import { z } from "zod";
import { apiError, apiOk } from "@/server/api";
import { applyRateLimit, getClientIp } from "@/server/security";
import { searchSuggestions } from "@/server/suggest";

const querySchema = z.object({
  q: z.string().trim().min(1).max(50),
  limit: z.number().int().min(1).max(12).default(8),
});

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = applyRateLimit(`search:suggest:${ip}`, 180);
  if (!rl.allowed) return apiError("RATE_LIMITED", "Too many requests", 429);

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: searchParams.get("q"),
    limit: Number(searchParams.get("limit") ?? "8"),
  });
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);

  const suggestions = await searchSuggestions(parsed.data.q, parsed.data.limit);
  return apiOk({ suggestions });
}
