import { z } from "zod";
import { apiError, apiOk } from "@/server/api";
import { prisma } from "@/server/db";
import { requireAdmin, requireUserId } from "@/server/security";

type Ctx = { params: Promise<{ providerId: string }> };

const schema = z.object({
  enabled: z.boolean().optional(),
  displayName: z.string().min(2).optional(),
  baseUrl: z.string().url().optional(),
  apiKey: z.string().min(8).optional(),
  timeoutMs: z.number().int().min(1000).max(20000).optional(),
  priority: z.number().int().min(1).max(1000).optional(),
});

export async function PATCH(request: Request, context: Ctx) {
  const actorId = requireUserId(request);
  if (!actorId) return apiError("UNAUTHORIZED", "Missing x-user-id header", 401);
  if (!requireAdmin(request)) return apiError("FORBIDDEN", "Admin only", 403);
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.message, 400);
  const { providerId } = await context.params;

  const config = await prisma.providerConfig.upsert({
    where: { providerId },
    update: parsed.data,
    create: {
      providerId,
      displayName: parsed.data.displayName ?? providerId,
      baseUrl: parsed.data.baseUrl ?? "https://example.com",
      ...parsed.data,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      actorRole: "ADMIN",
      action: "provider_config_update",
      targetType: "ProviderConfig",
      targetId: providerId,
      metadata: parsed.data,
    },
  });

  return apiOk(config);
}
