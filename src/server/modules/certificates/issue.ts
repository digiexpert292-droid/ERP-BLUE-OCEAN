import "server-only"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import {
  ATTENDANCE_MIN,
  awardFor,
  designOf,
  type CertificateTemplate,
  type Check,
} from "@/lib/exam-rules"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { nextId } from "@/server/ids/next-id"
import { notifyCertificate } from "@/server/modules/comms/exam-notices"
import { studentResults } from "@/server/modules/exams/transcripts"
import { gradeRulesFor } from "@/server/modules/exams/grades"
import { studentFees } from "@/server/modules/fees/stats"
import { studentAttendance } from "@/server/modules/schedule/attendance-stats"
import { certificatePrefix, listTemplates } from "./templates"

// Eligibility and issuing. Each certificate stores a snapshot of what was
// printed; `validKey` keeps one Valid certificate per student per template.

const seated = { status: { not: "CANCELLED" as const } }

export type Candidate = {
  studentId: string
  studentNo: string
  name: string
  fatherName: string
  batchId: string
  batch: string
  course: string
  programme: string
  award: string | null
  credits: number
  results: Check
  attendance: Check
  fees: Check
  /** Valid certificate numbers already issued, by template. */
  issued: Record<string, string>
}

type Place = {
  studentId: string
  student: { studentNo: string; name: string; fatherName: string }
  batch: {
    id: string
    code: string
    course: {
      id: string
      name: string
      credits: number
      units: unknown
      programme: { name: string }
    }
  }
}

const placeSelect = {
  studentId: true,
  student: { select: { studentNo: true, name: true, fatherName: true } },
  batch: {
    select: {
      id: true,
      code: true,
      course: {
        select: {
          id: true,
          name: true,
          credits: true,
          units: true,
          programme: { select: { name: true } },
        },
      },
    },
  },
} as const

async function candidateFor(ctx: Context, p: Place): Promise<Candidate> {
  const units = p.batch.course.units as string[]
  const [all, rules, att, fees, issued] = await Promise.all([
    studentResults(ctx, p.studentId, p.batch.course.id),
    gradeRulesFor(ctx.db),
    ctx.db.enrolment
      .findMany({
        where: {
          ...seated,
          studentId: p.studentId,
          batch: { courseId: p.batch.course.id },
        },
        select: { batchId: true },
      })
      .then((rows) =>
        studentAttendance(
          ctx,
          p.studentId,
          rows.map((r) => r.batchId),
        ),
      ),
    studentFees(ctx, p.studentId).catch(() => null),
    ctx.db.certificate.findMany({
      where: {
        studentId: p.studentId,
        status: "VALID",
        // A certificate belongs to one course; another course can have its own.
        OR: [
          { batch: { courseId: p.batch.course.id } },
          { batchId: null, course: p.batch.course.name },
        ],
      },
      select: { templateId: true, number: true },
    }),
  ])
  const published = all.filter((r) => r.published)
  const award = awardFor(published, units.length, rules)
  const rate = att.rate
  return {
    studentId: p.studentId,
    studentNo: p.student.studentNo,
    name: p.student.name,
    fatherName: p.student.fatherName,
    batchId: p.batch.id,
    batch: p.batch.code,
    course: p.batch.course.name,
    programme: p.batch.course.programme.name,
    award: award.award,
    credits: award.creditsEarned,
    results: {
      ok: award.complete,
      detail: award.complete
        ? `All ${units.length} units passed`
        : `${award.passedUnits} of ${units.length} units passed & published`,
    },
    attendance: {
      ok: rate !== null && rate >= ATTENDANCE_MIN,
      detail:
        rate === null ? "No classes yet" : `${rate}% (min ${ATTENDANCE_MIN}%)`,
    },
    fees: !fees
      ? { ok: false, detail: "Fees hidden" }
      : fees.balance <= 0
        ? { ok: true, detail: "Cleared" }
        : {
            ok: false,
            detail: `${formatMoney(fees.balance, fees.currency)} due`,
          },
    issued: Object.fromEntries(issued.map((c) => [c.templateId, c.number])),
  }
}

/** While valid: one certificate per template, student and course. */
export const validKeyOf = (
  templateId: string,
  studentId: string,
  courseId: string,
) => `${templateId}:${studentId}:${courseId}`

export function eligible(t: CertificateTemplate, c: Candidate) {
  return (
    (!t.needResults || c.results.ok) &&
    (!t.needAttendance || c.attendance.ok) &&
    (!t.needFees || c.fees.ok)
  )
}

/** Students holding a place on a batch, with the three checks. */
export async function issueCandidates(
  ctx: Context,
  { batchId, studentIds }: { batchId?: string; studentIds?: string[] } = {},
): Promise<Candidate[]> {
  await requirePermission(ctx, "certificates", "view")
  const places = await ctx.db.enrolment.findMany({
    where: {
      ...seated,
      ...(studentIds ? { studentId: { in: studentIds } } : {}),
      ...(batchId ? { batchId } : { batch: { status: { not: "UPCOMING" } } }),
    },
    orderBy: { student: { name: "asc" } },
    select: placeSelect,
  })
  const out: Candidate[] = []
  for (const p of places) out.push(await candidateFor(ctx, p))
  return out
}

export async function issueView(ctx: Context) {
  const [templates, candidates] = await Promise.all([
    listTemplates(ctx),
    issueCandidates(ctx),
  ])
  const batches = [
    ...new Map(candidates.map((c) => [c.batchId, c.batch])).entries(),
  ].map(([id, code]) => ({ id, code }))
  return {
    templates: templates.filter((t) => t.active),
    batches,
    candidates,
  }
}

export const issueSchema = z.object({
  templateId: z.string().min(1),
  /** The batch the certificate is for; the student's latest when left out. */
  batchId: z.string().min(1).optional(),
  studentIds: z.array(z.string().min(1)).min(1).max(200),
})

export type IssueOutcome = {
  issued: { studentId: string; number: string }[]
  skipped: { studentId: string; reason: string }[]
}

/**
 * Issues one certificate per student, each in its own transaction, so one
 * refusal (or a race on the same student) never undoes the others.
 */
export async function issueCertificatesFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<IssueOutcome>> {
  const parsed = issueSchema.safeParse(raw)
  if (!parsed.success)
    return { ok: false, error: "Please check the highlighted fields." }
  const { templateId, batchId, studentIds } = parsed.data
  try {
    await requirePermission(ctx, "certificates", "full")
  } catch {
    return { ok: false, error: "You do not have access to this." }
  }
  const template = (await listTemplates(ctx)).find((t) => t.id === templateId)
  if (!template) return { ok: false, error: "This template no longer exists." }
  if (!template.active)
    return { ok: false, error: "Turn this template on before issuing." }
  const prefix = await certificatePrefix(ctx.db, ctx.tenantId)

  const out: IssueOutcome = { issued: [], skipped: [] }
  for (const studentId of [...new Set(studentIds)]) {
    const place = await ctx.db.enrolment.findFirst({
      where: { ...seated, studentId, ...(batchId ? { batchId } : {}) },
      orderBy: { enrolledOn: "desc" },
      select: placeSelect,
    })
    if (!place) {
      out.skipped.push({
        studentId,
        reason: batchId ? "Not on this batch" : "Not enrolled",
      })
      continue
    }
    const c = await candidateFor(ctx, place)
    if (c.issued[templateId]) {
      out.skipped.push({ studentId, reason: "Already issued" })
      continue
    }
    if (!eligible(template, c)) {
      const missing = [
        template.needResults && !c.results.ok && "results",
        template.needAttendance && !c.attendance.ok && "attendance",
        template.needFees && !c.fees.ok && "fees",
      ].filter(Boolean)
      out.skipped.push({
        studentId,
        reason: `Not eligible: ${missing.join(", ")}`,
      })
      continue
    }
    const r = await runAction(
      ctx,
      {
        input: z.object({}),
        module: "certificates",
        permission: { module: "certificates", level: "full" },
        audit: (_, d: { id: string; number: string }) => ({
          action: "create",
          module: "certificates",
          recordType: "certificate",
          recordId: d.id,
          summary: `Issued certificate ${d.number} to ${c.name} (${template.name})`,
        }),
      },
      async ({ tx }) => {
        const number = await nextId(tx, ctx.tenantId, "certificate", {
          prefix,
        })
        try {
          const row = await tx.certificate.create({
            data: {
              tenantId: ctx.tenantId,
              number,
              templateId,
              studentId,
              batchId: c.batchId,
              studentName: c.name,
              course: c.course,
              award: c.award,
              design: designOf(template, c.credits || undefined),
              issuedOn: new Date(`${campusToday()}T00:00:00Z`),
              issuedById: ctx.viewer!.membershipId,
              validKey: validKeyOf(
                templateId,
                studentId,
                place.batch.course.id,
              ),
            },
          })
          return { id: row.id, number }
        } catch (e) {
          if (
            e instanceof Prisma.PrismaClientKnownRequestError &&
            e.code === "P2002"
          )
            throw new ActionError("Already issued")
          throw e
        }
      },
      {},
    )
    if (r.ok) {
      out.issued.push({ studentId, number: r.data.number })
      await notifyCertificate(ctx, r.data.number, "issued")
    } else out.skipped.push({ studentId, reason: r.error })
  }
  return { ok: true, data: out }
}
