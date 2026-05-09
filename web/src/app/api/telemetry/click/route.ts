import { NextRequest, NextResponse } from "next/server";
import { recordClickEvent } from "@/server/telemetry";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    scoreId?: string;
    source?: string;
    action?: "download" | "preview" | "open_official";
  };

  if (!body.scoreId || !body.source || !body.action) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  await recordClickEvent({
    scoreId: body.scoreId,
    source: body.source,
    action: body.action,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true });
}
