import "server-only"
import { z } from "zod"
import type { DiscountKind } from "@/lib/finance-rules"
import { siblingDiscounts, type SiblingPolicy } from "@/lib/fees-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requireFeesDesk } from "./access"

// Scholarships and the sibling policy are standing discounts. They are not
// asked for one by one: at enrolment they are applied to the new invoice as
// approved discounts. Changing them later never touches existing invoices.
// Permission row: "fees".

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

/** No sibling discount until the institute saves its policy. */
const NO_POLICY: SiblingPolicy = { second: 0, thirdPlus: 0 }

const kinds = ["Merit", "Need", "Sports", "Other"] as const
export type ScholarshipKind = (typeof kinds)[number]
const kindEnum = {
  Merit: "MERIT",
  Need: "NEED",
  Sports: "SPORTS",
  Other: "OTHER",
} as const satisfies Record<ScholarshipKind, string>
const kindLabel = Object.fromEntries(
  Object.entries(kindEnum).map(([label, value]) => [value, label]),
) as Record<(typeof kindEnum)[ScholarshipKind], ScholarshipKind>
/** The discount a scholarship becomes on an invoice. */
const asDiscount: Record<ScholarshipKind, DiscountKind> = {
  Merit: "Merit scholarship",
  Need: "Need-based",
  Sports: "Other",
  Other: "Other",
}

/** A student holding an enrolment that has not ended. */
const enrolled = {
  status: { in: ["PENDING_PAYMENT" as const, "ACTIVE" as const] },
}

// ---- Scholarships ----

export type ScholarshipRow = {
  id: string
  name: string
  kind: ScholarshipKind
  percent: number | null
  amount: number | null
  /** Who qualifies, in words. */
  rule: string
  studentId: string | null
  student: string | null
  studentNo: string | null
  validUntil: string | null
  /** Past its valid-until date. */
  expired: boolean
}

export async function listScholarships(
  ctx: Context,
): Promise<ScholarshipRow[]> {
  await requireFeesDesk(ctx)
  const today = campusToday()
  const rows = await ctx.db.scholarship.findMany({ orderBy: { name: "asc" } })
  const students = await ctx.db.student.findMany({
    where: {
      id: { in: rows.flatMap((r) => (r.studentId ? [r.studentId] : [])) },
    },
    select: { id: true, name: true, studentNo: true },
  })
  const byId = new Map(students.map((s) => [s.id, s]))
  return rows.map((r) => {
    const s = r.studentId ? byId.get(r.studentId) : undefined
    const validUntil = r.validUntil ? iso(r.validUntil) : null
    return {
      id: r.id,
      name: r.name,
      kind: kindLabel[r.kind],
      percent: r.percent,
      amount: r.amount === null ? null : num(r.amount),
      rule: (r.rule as { text?: string } | null)?.text ?? "",
      studentId: r.studentId,
      student: s?.name ?? null,
      studentNo: s?.studentNo ?? null,
      validUntil,
      expired: !!validUntil && validUntil < today,
    }
  })
}

export const scholarshipSchema = z
  .object({
    id: z.string().default(""),
    name: z.string().trim().min(3, "Enter the scholarship name.").max(120),
    kind: z.enum(kinds),
    /** Percent of the fee, or a fixed amount — one of the two. */
    percent: z.coerce.number().int().min(0).max(100).default(0),
    amount: z.coerce.number().int().min(0).max(99_999_999).default(0),
    rule: z.string().trim().max(300).default(""),
    studentId: z.string().default(""),
    validUntil: z.union([z.iso.date(), z.literal("")]).default(""),
  })
  .refine((v) => v.percent > 0 !== v.amount > 0, {
    message: "Give a percent or a fixed amount, not both.",
    path: ["percent"],
  })

export function saveScholarshipFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: scholarshipSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: input.id ? "update" : "create",
        module: "fees",
        recordType: "scholarship",
        recordId: r.id,
        summary: `Scholarship ${input.id ? "updated" : "added"}: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.studentId) {
        const student = await tx.student.findFirst({
          where: { id: input.studentId },
          select: { id: true },
        })
        if (!student)
          throw new ActionError("Choose a student.", {
            studentId: ["Choose a student."],
          })
      }
      const data = {
        name: input.name,
        kind: kindEnum[input.kind],
        percent: input.percent || null,
        amount: input.amount || null,
        rule: input.rule ? { text: input.rule } : undefined,
        studentId: input.studentId || null,
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
      }
      if (input.id) {
        const found = await tx.scholarship.findFirst({
          where: { id: input.id },
          select: { id: true },
        })
        if (!found) throw new ActionError("This scholarship no longer exists.")
        return tx.scholarship.update({
          where: { id: found.id },
          data,
          select: { id: true },
        })
      }
      return tx.scholarship.create({
        data: { tenantId: ctx.tenantId, ...data },
        select: { id: true },
      })
    },
    raw,
  )
}

// ---- Sibling policy ----

export async function getSiblingPolicy(ctx: Context): Promise<SiblingPolicy> {
  await requireFeesDesk(ctx)
  return readPolicy(ctx.db, ctx.tenantId)
}

async function readPolicy(
  db: TenantDb | TenantTx,
  tenantId: string,
): Promise<SiblingPolicy> {
  const row = await db.siblingPolicy.findFirst({ where: { tenantId } })
  return row
    ? { second: row.secondPercent, thirdPlus: row.thirdPlusPercent }
    : NO_POLICY
}

const pct = z.coerce.number().int().min(0, "0 to 100.").max(100, "0 to 100.")
export const siblingPolicySchema = z.object({ second: pct, thirdPlus: pct })

export function saveSiblingPolicyFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<SiblingPolicy>> {
  return runAction(
    ctx,
    {
      input: siblingPolicySchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "fees",
        recordType: "sibling_policy",
        recordId: ctx.tenantId,
        summary: `Sibling policy: 2nd child ${input.second}%, 3rd and more ${input.thirdPlus}%`,
      }),
    },
    async ({ tx }, input) => {
      await tx.siblingPolicy.upsert({
        where: { tenantId: ctx.tenantId },
        create: {
          tenantId: ctx.tenantId,
          secondPercent: input.second,
          thirdPlusPercent: input.thirdPlus,
        },
        update: {
          secondPercent: input.second,
          thirdPlusPercent: input.thirdPlus,
        },
      })
      return input
    },
    raw,
  )
}

export type Family = {
  guardianId: string
  guardian: string
  children: {
    id: string
    name: string
    studentNo: string
    admittedOn: string
  }[]
}

/** Guardians with two or more children studying now, oldest admission first. */
export async function listFamilies(ctx: Context): Promise<Family[]> {
  await requireFeesDesk(ctx)
  const guardians = await ctx.db.guardian.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      students: {
        select: {
          student: {
            select: {
              id: true,
              name: true,
              studentNo: true,
              enrolments: {
                where: enrolled,
                orderBy: { enrolledOn: "asc" },
                take: 1,
                select: { enrolledOn: true },
              },
            },
          },
        },
      },
    },
  })
  return guardians.flatMap((g) => {
    const children = g.students
      .map(({ student: s }) => ({
        id: s.id,
        name: s.name,
        studentNo: s.studentNo,
        admittedOn: s.enrolments[0] ? iso(s.enrolments[0].enrolledOn) : "",
      }))
      .filter((c) => c.admittedOn)
      .sort((a, b) => a.admittedOn.localeCompare(b.admittedOn))
    return children.length >= 2
      ? [{ guardianId: g.id, guardian: g.name, children }]
      : []
  })
}

// ---- What a student gets at enrolment ----

export type PolicyDiscount = {
  kind: DiscountKind
  /** Shown on the invoice, e.g. "Sibling policy · 2nd child". */
  reason: string
  percent: number | null
  amount: number | null
}

/**
 * The standing discounts a student gets on a new invoice: the sibling
 * discount (children sharing a guardian, by admission order, counting this
 * enrolment as the newest) and every scholarship they hold that has not expired.
 */
export async function policyDiscountsFor(
  db: TenantDb | TenantTx,
  tenantId: string,
  studentId: string,
): Promise<PolicyDiscount[]> {
  const today = campusToday()
  const [policy, links, held] = await Promise.all([
    readPolicy(db, tenantId),
    db.studentGuardian.findMany({
      where: { studentId },
      select: { guardianId: true },
    }),
    db.scholarship.findMany({
      where: {
        studentId,
        OR: [{ validUntil: null }, { validUntil: { gte: new Date(today) } }],
      },
      orderBy: { name: "asc" },
    }),
  ])

  const out: PolicyDiscount[] = []
  if (links.length && (policy.second || policy.thirdPlus)) {
    const siblings = await db.student.findMany({
      where: {
        id: { not: studentId },
        guardians: {
          some: { guardianId: { in: links.map((l) => l.guardianId) } },
        },
        enrolments: { some: enrolled },
      },
      select: {
        id: true,
        enrolments: {
          where: enrolled,
          orderBy: { enrolledOn: "asc" },
          take: 1,
          select: { enrolledOn: true },
        },
      },
    })
    if (siblings.length) {
      const children = [
        ...siblings.map((s) => ({
          id: s.id,
          admittedOn: iso(s.enrolments[0]!.enrolledOn),
        })),
        // This enrolment is the newest; a student already enrolled keeps their place.
        { id: studentId, admittedOn: "9999-12-31" },
      ]
      const percent = siblingDiscounts(children, policy)[studentId] ?? 0
      if (percent > 0)
        out.push({
          kind: "Sibling",
          reason: `Sibling policy · child ${siblings.length + 1}`,
          percent,
          amount: null,
        })
    }
  }
  for (const s of held)
    out.push({
      kind: asDiscount[kindLabel[s.kind]],
      reason: `Scholarship · ${s.name}`,
      percent: s.percent,
      amount: s.amount === null ? null : num(s.amount),
    })
  return out
}

/** For the enrolment wizard's review step. */
export async function previewPolicyDiscounts(
  ctx: Context,
  studentId: string,
): Promise<PolicyDiscount[]> {
  await requireFeesDesk(ctx)
  return policyDiscountsFor(ctx.db, ctx.tenantId, studentId)
}

/** Students a scholarship can be given to: anyone still studying or about to. */
export async function scholarshipStudents(
  ctx: Context,
): Promise<{ id: string; studentNo: string; name: string }[]> {
  await requireFeesDesk(ctx)
  return ctx.db.student.findMany({
    where: { status: { notIn: ["COMPLETED", "WITHDRAWN"] } },
    orderBy: { name: "asc" },
    select: { id: true, studentNo: true, name: true },
  })
}

export const deleteScholarshipSchema = z.object({ id: z.string().min(1) })

/**
 * Deletes a scholarship. Discounts it already gave stay on the invoices;
 * new invoices no longer get it.
 */
export function deleteScholarshipFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: deleteScholarshipSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input) => ({
        action: "delete",
        module: "fees",
        recordType: "scholarship",
        recordId: input.id,
        summary: "Scholarship deleted",
      }),
    },
    async ({ tx }, { id }) => {
      const found = await tx.scholarship.findFirst({
        where: { id },
        select: { id: true },
      })
      if (!found) throw new ActionError("This scholarship no longer exists.")
      await tx.scholarship.delete({ where: { id } })
      return { id }
    },
    raw,
  )
}
