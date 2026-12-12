import "server-only"
import { z } from "zod"
import {
  aiFeatures,
  canRun,
  featureById,
  type AiFeature,
  type AiState,
} from "@/lib/ai/rules"
import { campusToday } from "@/lib/time"
import type { TenantSettings } from "@/lib/tenancy"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { aiReady } from "@/server/integrations/ai"

// AI credits per institute per month (ai_usage) and the feature switches
// (tenants.settings.aiOff). The monthly limit is tenant.limits.aiCredits.

export type AiServerState = AiState & { ready: boolean }

/** First day of the current campus month, as stored in ai_usage.month. */
export const monthKey = (today = campusToday()) =>
  new Date(`${today.slice(0, 7)}-01T00:00:00Z`)

async function tenantAi(db: TenantDb | TenantTx, tenantId: string) {
  const t = await db.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { settings: true, limits: true },
  })
  return {
    off: (t.settings as TenantSettings).aiOff ?? [],
    limit: Number((t.limits as { aiCredits?: number }).aiCredits ?? 0),
  }
}

export async function aiState(ctx: Context): Promise<AiServerState> {
  const [{ off, limit }, usage] = await Promise.all([
    tenantAi(ctx.db, ctx.tenantId),
    ctx.db.aiUsage.findFirst({ where: { month: monthKey() } }),
  ])
  return {
    ready: aiReady(),
    moduleOn: ctx.modules.has("ai"),
    used: usage?.used ?? 0,
    limit,
    off,
  }
}

/** Refuses (ActionError) when the feature can't run; otherwise takes its credits. */
export async function spendCredits(
  tx: TenantTx,
  ctx: Context,
  feature: AiFeature,
): Promise<number> {
  const { off, limit } = await tenantAi(tx, ctx.tenantId)
  const month = monthKey()
  const row = await tx.aiUsage.findFirst({ where: { month } })
  const state: AiState = {
    moduleOn: ctx.modules.has("ai"),
    used: row?.used ?? 0,
    limit,
    off,
  }
  const why = canRun(state, feature)
  if (why) throw new ActionError(why)
  const cost = featureById(feature).cost
  if (!row) {
    await tx.aiUsage.create({ data: { month, used: cost } as never })
  } else {
    const { count } = await tx.aiUsage.updateMany({
      where: { month, used: { lte: limit - cost } },
      data: { used: { increment: cost } },
    })
    if (!count) throw new ActionError("Not enough AI credits this month.")
  }
  return cost
}

/** Why a feature can't run right now (no key, plan, switch, credits), or null. */
export async function blockedReason(
  ctx: Context,
  feature: AiFeature,
): Promise<string | null> {
  const state = await aiState(ctx)
  if (!state.ready) return "AI is off"
  return canRun(state, feature)
}

const featureIds = aiFeatures.map((f) => f.id) as [AiFeature, ...AiFeature[]]

export async function setAiFeatureFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ feature: z.enum(featureIds), on: z.boolean() }),
      module: "ai",
      permission: { module: "settings", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "settings",
        recordType: "tenant",
        recordId: ctx.tenantId,
        summary: `AI ${featureById(input.feature).label} switched ${input.on ? "on" : "off"}`,
        changes: input,
      }),
    },
    async ({ tx, tenantId }, input) => {
      const t = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { settings: true },
      })
      const settings = t.settings as TenantSettings
      const off = new Set(settings.aiOff ?? [])
      if (input.on) off.delete(input.feature)
      else off.add(input.feature)
      await tx.tenant.update({
        where: { id: tenantId },
        data: { settings: { ...settings, aiOff: [...off] } },
      })
      return { off: [...off] }
    },
    raw,
  )
}
