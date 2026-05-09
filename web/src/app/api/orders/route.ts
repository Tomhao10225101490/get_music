import { z } from "zod";
import { apiError, apiOk } from "@/server/api";
import { createOrder } from "@/server/orders";
import { applyRateLimit, getClientIp, requireUserId } from "@/server/security";

const schema = z.object({
  scoreId: z.string().min(2),
  amount: z.number().nonnegative(),
  currency: z.string().default("USD"),
  idempotency: z.string().min(8),
});

export async function POST(request: Request) {
  const userId = requireUserId(request);
  if (!userId) return apiError("UNAUTHORIZED", "Missing x-user-id header", 401);
  const limit = applyRateLimit(`orders:${getClientIp(request)}:${userId}`, 40);
  if (!limit.allowed) return apiError("RATE_LIMITED", "Too many requests", 429);

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);

  const order = await createOrder({ userId, ...parsed.data });
  return apiOk(order, 201);
}
