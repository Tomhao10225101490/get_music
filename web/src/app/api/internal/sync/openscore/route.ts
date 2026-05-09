import { NextResponse } from "next/server";
import { syncOpenScoreLiederAdvanced } from "@/server/crawler";
import { CircuitBreaker, RateLimiter } from "@/server/recovery";

// 创建断路器和速率限制器实例
const circuitBreaker = new CircuitBreaker(5, 2, 60000);
const rateLimiter = new RateLimiter(10, 1); // 每秒最多10个请求

export async function POST(request: Request) {
  const token = request.headers.get("x-sync-token");
  if (!token || token !== process.env.INTERNAL_SYNC_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL is required" }, { status: 500 });
  }

  try {
    // 应用速率限制
    await rateLimiter.acquire(1);

    // 通过断路器执行同步
    const stats = await circuitBreaker.execute(() => syncOpenScoreLiederAdvanced());

    return NextResponse.json({
      ok: true,
      stats,
      circuitBreakerState: circuitBreaker.getState(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";

    return NextResponse.json(
      {
        ok: false,
        error: message,
        circuitBreakerState: circuitBreaker.getState(),
      },
      { status: 500 },
    );
  }
}
