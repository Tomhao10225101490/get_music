import { NextResponse } from "next/server";
import { getAssetById, proxyAsset } from "@/server/openscore";

type RouteContext = {
  params: Promise<{ assetId: string }>;
};

export async function GET(_: Request, context: RouteContext) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Asset store unavailable" }, { status: 404 });
  }
  const { assetId } = await context.params;
  const asset = await getAssetById(assetId);
  if (!asset) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }
  try {
    const proxied = await proxyAsset(asset);
    const headers = new Headers(proxied.headers);
    headers.set("Content-Disposition", `attachment; filename="${asset.fileName}"`);
    return new Response(proxied.body, { status: 200, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return NextResponse.json({ error: "Proxy failed", message }, { status: 502 });
  }
}
