import { NextResponse } from "next/server";
import {
  getCrawlerMetrics,
  getSyncJobHistory,
  diagnoseCrawler,
  validateDataIntegrity,
  cleanupOldSyncJobs,
} from "@/server/monitoring";

export async function GET(request: Request) {
  const token = request.headers.get("x-admin-token");
  if (!token || token !== process.env.ADMIN_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "metrics";

  try {
    switch (action) {
      case "metrics":
        const metrics = await getCrawlerMetrics();
        return NextResponse.json({ ok: true, data: metrics });

      case "history":
        const limit = parseInt(searchParams.get("limit") || "20");
        const history = await getSyncJobHistory(limit);
        return NextResponse.json({ ok: true, data: history });

      case "diagnose":
        const diagnosis = await diagnoseCrawler();
        return NextResponse.json({ ok: true, data: diagnosis });

      case "validate":
        const validation = await validateDataIntegrity();
        return NextResponse.json({ ok: true, data: validation });

      case "cleanup":
        const daysToKeep = parseInt(searchParams.get("daysToKeep") || "30");
        const deletedCount = await cleanupOldSyncJobs(daysToKeep);
        return NextResponse.json({
          ok: true,
          data: { deletedCount, daysToKeep },
        });

      default:
        return NextResponse.json(
          { error: "Unknown action" },
          { status: 400 },
        );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 },
    );
  }
}
