import crypto from "node:crypto";

const rateWindow = 60_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

export function getRequestId() {
  return crypto.randomUUID();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function applyRateLimit(key: string, limit: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + rateWindow });
    return { allowed: true, remaining: limit - 1, resetAt: now + rateWindow };
  }
  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }
  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

export function requireUserId(request: Request): string | null {
  return request.headers.get("x-user-id");
}

export function requireAdmin(request: Request): boolean {
  return request.headers.get("x-admin-role") === "admin";
}

export function signToken(payload: string): string {
  const secret = process.env.DOWNLOAD_TOKEN_SECRET ?? "dev-secret";
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}
