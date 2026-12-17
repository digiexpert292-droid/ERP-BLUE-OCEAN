import "server-only"
import { z } from "zod"
import { setupSteps, type SetupStepId } from "@/lib/setup-rules"
import type { TenantBranding, TenantSettings } from "@/lib/tenancy"
import { runAction, type ActionResult } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

// First-run setup. A step is done when the institute has what it asks for
// (a programme, an intake, a course, a fee plan, staff, students, …), or once
// the admin marks it done or skipped in the wizard.
// Permission row: "settings" (Settings & audit log).

export async function setupDone(ctx: Context): Promise<SetupStepId[]> {
  await requirePermission(ctx, "settings", "view")
  const [
    tenant,
    marked,
    intakes,
    courses,
    staff,
    trainers,
    students,
    programmes,
    feePlans,
  ] = await Promise.all([
    ctx.db.tenant.findUniqueOrThrow({
      where: { id: ctx.tenantId },
      select: { settings: true, branding: true },
    }),
    ctx.db.setupProgress.findMany({ select: { step: true } }),
    ctx.db.intake.count(),
    ctx.db.course.count(),
    ctx.db.staffMember.count(),
    ctx.db.trainer.count(),
    ctx.db.student.count(),
    ctx.db.programme.count(),
    ctx.db.feePlan.count(),
  ])
  const settings = tenant.settings as TenantSettings
  const branding = tenant.branding as TenantBranding
  const facts: Record<SetupStepId, boolean> = {
    profile: !!(settings.address && settings.phone && settings.supportEmail),
    branding: branding.logo?.startsWith("/api/brand/") ?? false,
    structure: programmes > 0,
    sessions: intakes > 0,
    courses: courses > 0,
    fees: feePlans > 0,
    staff: staff + trainers > 0,
    students: students > 0,
  }
  const marks = new Set(marked.map((m) => m.step))
  return setupSteps.map((s) => s.id).filter((id) => facts[id] || marks.has(id))
}

export const markStepSchema = z.object({
  step: z.enum(setupSteps.map((s) => s.id) as [SetupStepId, ...SetupStepId[]]),
})

/** Records a step as done (or skipped) in the setup wizard. */
export function markSetupStepFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ step: SetupStepId }>> {
  return runAction(
    ctx,
    {
      input: markStepSchema,
      module: "core",
      permission: { module: "settings", level: "full" },
    },
    async ({ tx }, input) => {
      await tx.setupProgress.upsert({
        where: { tenantId_step: { tenantId: ctx.tenantId, step: input.step } },
        create: { tenantId: ctx.tenantId, step: input.step },
        update: {},
      })
      return input
    },
    raw,
  )
}
