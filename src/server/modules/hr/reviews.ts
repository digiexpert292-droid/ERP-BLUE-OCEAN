import "server-only"
import { z } from "zod"
import {
  appraisalCriteria,
  appraisalScore,
  appraisalYear,
  type OnboardingStep,
} from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { latestContracts, loadPeople } from "./people"

// Onboarding (worked out from records HR already keeps) and yearly
// appraisals, both shown on the HR overview. Permission row: "staff".

export type OnboardingRow = {
  userId: string
  name: string
  designation: string
  href: string
  joined: string
  missing: OnboardingStep[]
}

/** People with an onboarding step still open, newest joiner first. */
export async function onboarding(ctx: Context): Promise<OnboardingRow[]> {
  await requirePermission(ctx, "staff", "view")
  const people = await loadPeople(ctx.db)
  const [contracts, documents] = await Promise.all([
    latestContracts(
      ctx.db,
      people.map((p) => p.id),
    ),
    ctx.db.document.findMany({
      where: {
        status: { not: "REJECTED" },
        OR: [{ staffId: { not: null } }, { trainerId: { not: null } }],
      },
      select: { staffId: true, trainerId: true },
    }),
  ])
  const withDocs = new Set(documents.map((d) => d.staffId ?? d.trainerId))
  return people
    .map((p) => {
      const c = contracts.get(p.id)
      const open: [OnboardingStep, boolean][] = [
        ["Login active", p.status !== "Invited"],
        ["Contract", Boolean(c)],
        ["Signed copy", Boolean(c?.fileUrl)],
        ["Salary account", Boolean(p.bank || c?.bankAccount)],
        ["Documents", withDocs.has(p.recordId)],
      ]
      return {
        userId: p.id,
        name: p.name,
        designation: p.designation,
        href: p.href,
        joined: p.joined,
        missing: open.filter(([, done]) => !done).map(([step]) => step),
      }
    })
    .filter((p) => p.missing.length > 0)
    .sort((a, b) => b.joined.localeCompare(a.joined))
}

export type AppraisalRow = {
  userId: string
  name: string
  designation: string
  href: string
  status: "Due" | "Draft" | "Completed"
  ratings: number[]
  score: number | null
  comments: string
}

export type AppraisalsView = { year: string; rows: AppraisalRow[] }

/** This year's appraisal for everyone on HR. */
export async function appraisals(ctx: Context): Promise<AppraisalsView> {
  await requirePermission(ctx, "staff", "view")
  const year = appraisalYear(campusToday())
  const [people, saved] = await Promise.all([
    loadPeople(ctx.db),
    ctx.db.appraisal.findMany({ where: { year } }),
  ])
  const byUser = new Map(saved.map((a) => [a.userId, a]))
  return {
    year,
    rows: people.map((p) => {
      const a = byUser.get(p.id)
      const ratings = (a?.ratings as number[] | undefined) ?? []
      return {
        userId: p.id,
        name: p.name,
        designation: p.designation,
        href: p.href,
        status: !a ? "Due" : a.status === "COMPLETED" ? "Completed" : "Draft",
        ratings,
        score: appraisalScore(ratings),
        comments: a?.comments ?? "",
      }
    }),
  }
}

const rating = z.coerce.number().int().min(1, "Rate 1 to 5.").max(5)

export const appraisalSchema = z.object({
  userId: z.string().min(1),
  ratings: z.array(rating).length(appraisalCriteria.length),
  comments: z.string().trim().max(2000),
  complete: z.boolean(),
})

/**
 * Saves this year's appraisal as a draft, or completes it. A completed
 * appraisal is final for the year.
 */
export function saveAppraisalFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const year = appraisalYear(campusToday())
  return runAction(
    ctx,
    {
      input: appraisalSchema,
      module: "hr",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "staff",
        recordType: "appraisal",
        recordId: r.id,
        summary: `Appraisal ${year} ${input.complete ? "completed" : "saved as draft"}`,
      }),
    },
    async ({ tx, tenantId }, input) => {
      const [person] = await loadPeople(tx, { userId: input.userId })
      if (!person) throw new ActionError("This person is not on HR.")
      const where = {
        tenantId_userId_year: { tenantId, userId: input.userId, year },
      }
      const current = await tx.appraisal.findUnique({ where })
      if (current?.status === "COMPLETED")
        throw new ActionError("This year's appraisal is already completed.")
      const data = {
        ratings: input.ratings,
        comments: input.comments,
        status: input.complete ? ("COMPLETED" as const) : ("DRAFT" as const),
        reviewerId: ctx.viewer?.membershipId ?? null,
      }
      return tx.appraisal.upsert({
        where,
        create: { tenantId, userId: input.userId, year, ...data },
        update: data,
        select: { id: true },
      })
    },
    raw,
  )
}
