import { z } from "zod";
import { apiError, apiOk } from "@/server/api";
import { markPaymentSucceeded } from "@/server/orders";
import { applyRateLimit, getClientIp } from "@/server/security";

const schema = z.object({
  event: z.literal("payment.succeeded"),
  orderId: z.string().min(2),
  userId: z.string().min(2),
  providerPaymentId: z.string().min(2),
  amount: z.number().nonnegative(),
  provider: z.string().min(2),
});

export async function POST(request: Request) {
  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET ?? "dev-webhook-secret";
  const signature = request.headers.get("x-webhook-signature");
  if (signature !== webhookSecret) {
    return apiError("INVALID_SIGNATURE", "Webhook signature mismatch", 401);
  }
  const limit = applyRateLimit(`webhook:${getClientIp(request)}`, 200);
  if (!limit.allowed) return apiError("RATE_LIMITED", "Too many webhook requests", 429);

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);

  await markPaymentSucceeded(parsed.data);
  return apiOk({ ok: true });
}
