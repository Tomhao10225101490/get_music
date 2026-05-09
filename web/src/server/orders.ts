import { prisma } from "./db";
import { signToken } from "./security";

export async function ensureUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user) return user;
  return prisma.user.create({
    data: { id: userId, email: `${userId}@placeholder.local` },
  });
}

export async function createOrder(params: {
  userId: string;
  scoreId: string;
  amount: number;
  currency?: string;
  idempotency: string;
}) {
  await ensureUser(params.userId);
  return prisma.order.upsert({
    where: { idempotency: params.idempotency },
    update: {},
    create: {
      userId: params.userId,
      scoreId: params.scoreId,
      amount: params.amount,
      currency: params.currency ?? "USD",
      idempotency: params.idempotency,
    },
  });
}

export async function markPaymentSucceeded(params: {
  orderId: string;
  userId: string;
  providerPaymentId: string;
  amount: number;
  provider: string;
}) {
  const order = await prisma.order.update({
    where: { id: params.orderId },
    data: { status: "PAID" },
  });
  await prisma.payment.upsert({
    where: { orderId: params.orderId },
    update: {
      status: "SUCCEEDED",
      providerPaymentId: params.providerPaymentId,
      amount: params.amount,
    },
    create: {
      orderId: params.orderId,
      userId: params.userId,
      provider: params.provider,
      providerPaymentId: params.providerPaymentId,
      amount: params.amount,
      currency: order.currency,
      status: "SUCCEEDED",
    },
  });
  await prisma.entitlement.upsert({
    where: { orderId: params.orderId },
    update: {},
    create: {
      orderId: params.orderId,
      userId: params.userId,
      scoreId: order.scoreId,
    },
  });
}

export async function issueDownloadToken(params: {
  userId: string;
  scoreId: string;
  targetUrl: string;
  ttlSeconds?: number;
}) {
  const raw = `${params.userId}:${params.scoreId}:${Date.now()}:${Math.random()}`;
  const token = signToken(raw);
  const expiresAt = new Date(Date.now() + (params.ttlSeconds ?? 300) * 1000);
  await prisma.downloadToken.create({
    data: {
      tokenHash: token,
      userId: params.userId,
      scoreId: params.scoreId,
      targetUrl: params.targetUrl,
      expiresAt,
    },
  });
  return token;
}
