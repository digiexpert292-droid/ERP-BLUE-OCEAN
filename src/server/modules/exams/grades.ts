import "server-only"
import { z } from "zod"
import { gradeRules, type GradeRule } from "@/lib/exam-rules"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo, requirePermission } from "@/server/guards/guards"

// Grade bands for the whole institute (Call 1). Until an admin saves a set,
// the Pearson defaults apply. Saving replaces the whole set.

/** The institute's bands, highest first; the defaults when none are saved. */
export async function gradeRulesFor(
  db: Context["db"] | TenantTx,
): Promise<GradeRule[]> {
  const rows = await db.gradeRule.findMany({
    where: { programmeId: null },
    orderBy: { minScore: "desc" },
  })
  return rows.length
    ? rows.map((r) => ({ grade: r.grade, min: r.minScore, passing: r.passing }))
    : gradeRules
}

/** The bands for the grade rules screens, and whether the viewer may change them. */
export async function gradeRulesView(
  ctx: Context,
): Promise<{ rules: GradeRule[]; canEdit: boolean }> {
  await requirePermission(ctx, "exams", "view")
  return {
    rules: await gradeRulesFor(ctx.db),
    canEdit: await canDo(ctx, "exams", "full"),
  }
}

const rulesSchema = z.object({
  rules: z
    .array(
      z.object({
        grade: z.string().trim().min(1, "Every band needs a name.").max(30),
        min: z.number().int().min(0).max(100, "Minimums go from 0 to 100."),
        passing: z.boolean(),
      }),
    )
    .min(2, "Add at least two bands.")
    .max(10),
})

/** Why a set of bands cannot be saved, or null. */
function problemWith(rules: GradeRule[]): string | null {
  const names = rules.map((r) => r.grade.toLowerCase())
  if (new Set(names).size !== names.length)
    return "Grade names must be different."
  if (new Set(rules.map((r) => r.min)).size !== rules.length)
    return "Two bands have the same minimum."
  if (!rules.some((r) => r.min === 0)) return "One band must start at 0."
  if (!rules.some((r) => r.passing)) return "At least one band must be a pass."
  return null
}

export function saveGradeRulesFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: rulesSchema,
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "exams",
        recordType: "grade_rules",
        recordId: "institute",
        summary: `Saved grade rules: ${[...input.rules]
          .sort((a, b) => b.min - a.min)
          .map((r) => `${r.grade} ${r.min}`)
          .join(", ")}`,
      }),
    },
    async ({ tx }, input) => {
      const problem = problemWith(input.rules)
      if (problem) throw new ActionError(problem)
      const sorted = [...input.rules].sort((a, b) => b.min - a.min)
      await tx.gradeRule.deleteMany({ where: { programmeId: null } })
      await tx.gradeRule.createMany({
        data: sorted.map((r, i) => ({
          tenantId: ctx.tenantId,
          programmeId: null,
          grade: r.grade,
          minScore: r.min,
          passing: r.passing,
          sortOrder: i,
        })),
      })
      return { count: sorted.length }
    },
    raw,
  )
}
