import { apiError } from "@/server/api";
import { prisma } from "@/server/db";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_: Request, context: Ctx) {
  const { token } = await context.params;
  const row = await prisma.downloadToken.findUnique({
    where: { tokenHash: token },
  });
  if (!row) return apiError("NOT_FOUND", "Invalid token", 404);
  if (row.usedAt) return apiError("TOKEN_USED", "Token already used", 410);
  if (new Date() > row.expiresAt) return apiError("TOKEN_EXPIRED", "Token expired", 410);

  await prisma.downloadToken.update({
    where: { id: row.id },
    data: { usedAt: new Date() },
  });
  return Response.redirect(row.targetUrl, 302);
}
