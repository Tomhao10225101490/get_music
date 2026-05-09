import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { requireUserId } from "@/server/security";
import { getScoreDetail } from "@/server/search";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_: Request, context: RouteContext) {
  const { id } = await context.params;
  const detail = await getScoreDetail(id);

  if (!detail) {
    return NextResponse.json({ error: "Score not found." }, { status: 404 });
  }
  const userId = requireUserId(_);
  const entitlement =
    userId && process.env.DATABASE_URL
      ? await prisma.entitlement.findFirst({ where: { userId, scoreId: id } })
      : null;
  return NextResponse.json({
    ...detail,
    entitlementStatus: entitlement ? "active" : "none",
  });
}
