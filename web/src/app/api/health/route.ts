import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { snapshotMetrics } from "@/server/metrics";
import { logEvent } from "@/server/observability";
import { getProviderHealth } from "@/server/search";

export async function GET() {
  const liveness = {
    status: "alive",
    service: "score-search-web",
    timestamp: new Date().toISOString(),
  };
  logEvent("info", "healthcheck.liveness", liveness);
  return NextResponse.json(liveness);
}

export async function POST() {
  const checks = {
    db: false,
    providers: getProviderHealth(),
  };
  try {
    if (process.env.DATABASE_URL) {
      await prisma.$queryRaw`SELECT 1`;
    }
    checks.db = true;
  } catch {
    checks.db = false;
  }
  const ready = checks.db;
  const payload = {
    status: ready ? "ready" : "not_ready",
    timestamp: new Date().toISOString(),
    checks,
    metrics: snapshotMetrics(),
  };
  return NextResponse.json(payload, { status: ready ? 200 : 503 });
}
