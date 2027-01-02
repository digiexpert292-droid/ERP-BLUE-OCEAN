import "server-only"
import { z } from "zod"
import type { CertificateStatus as DbStatus } from "@/generated/prisma/enums"
import type { CertificateData } from "@/components/exams/exam-ui"
import type {
  CertificateDesign,
  CertificateStatus,
  CertificateTemplate,
  Check,
} from "@/lib/exam-rules"
import { designOf } from "@/lib/exam-rules"
import { campusToday } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import {
  AccessError,
  accessLevel,
  canDo,
  requirePermission,
} from "@/server/guards/guards"
import { nextId } from "@/server/ids/next-id"
import { notifyCertificate } from "@/server/modules/comms/exam-notices"
import { resultStudents } from "@/server/modules/exams/scope"
import { issueCandidates, validKeyOf, type Candidate } from "./issue"
import { certificatePrefix, templateFromRow } from "./templates"

// The certificate register, cancel and re-issue, the student's own
// certificates and the public verify check.

export const certificateStatusFromDb: Record<DbStatus, CertificateStatus> = {
  VALID: "Valid",
  CANCELLED: "Cancelled",
  REPLACED: "Replaced",
}
const iso = (d: Date) => d.toISOString().slice(0, 10)

export type RegisterRow = {
  number: string
  studentId: string
  studentNo: string
  studentName: string
  template: string
  course: string
  batch: string
  award?: string
  issued: string
  status: CertificateStatus
}

const include = {
  template: true,
  student: { select: { id: true, studentNo: true, fatherName: true } },
  batch: {
    select: {
      code: true,
      course: {
        select: {
          id: true,
          credits: true,
          programme: { select: { name: true } },
        },
      },
    },
  },
  issuedBy: { select: { name: true } },
  replaces: { select: { number: true } },
  replacedBy: { select: { number: true } },
} as const

/** Certificates a viewer may open: all for the desk, else own or children's. */
async function ownScope(ctx: Context): Promise<string[] | null> {
  await requirePermission(ctx, "certificates", "view")
  if ((await accessLevel(ctx, "certificates")) !== "own") return null
  return (await resultStudents(ctx).catch(() => [])) ?? []
}

export async function certificateRegister(
  ctx: Context,
): Promise<{ rows: RegisterRow[]; templates: string[] }> {
  const scope = await ownScope(ctx)
  if (scope) throw new AccessError("FORBIDDEN")
  const [rows, templates] = await Promise.all([
    ctx.db.certificate.findMany({
      orderBy: { createdAt: "desc" },
      include,
    }),
    ctx.db.certificateTemplate.findMany({ select: { name: true } }),
  ])
  return {
    rows: rows.map((c) => ({
      number: c.number,
      studentId: c.studentId,
      studentNo: c.student.studentNo,
      studentName: c.studentName,
      template: c.template.name,
      course: c.course,
      batch: c.batch?.code ?? "",
      award: c.award ?? undefined,
      issued: iso(c.issuedOn),
      status: certificateStatusFromDb[c.status],
    })),
    templates: templates.map((t) => t.name),
  }
}

export type CertificateDetail = {
  number: string
  studentId: string
  studentNo: string
  studentName: string
  course: string
  batch: string
  award?: string
  issued: string
  issuedBy: string
  status: CertificateStatus
  cancelReason?: string
  replaces?: string
  replacedBy?: string
  /** As printed: later changes to the template do not show here. */
  template: CertificateTemplate
  data: CertificateData
}

function detailOf(
  c: Awaited<ReturnType<typeof findCert>> & object,
): CertificateDetail {
  const design = c.design as CertificateDesign | null
  return {
    number: c.number,
    studentId: c.studentId,
    studentNo: c.student.studentNo,
    studentName: c.studentName,
    course: c.course,
    batch: c.batch?.code ?? "",
    award: c.award ?? undefined,
    issued: iso(c.issuedOn),
    issuedBy: c.issuedBy.name,
    status: certificateStatusFromDb[c.status],
    cancelReason: c.cancelReason ?? undefined,
    replaces: c.replaces?.number,
    replacedBy: c.replacedBy?.number,
    template: { ...templateFromRow(c.template), ...design },
    data: {
      number: c.number,
      studentName: c.studentName,
      studentId: c.student.studentNo,
      fatherName: c.student.fatherName,
      course: c.course,
      programme: c.batch?.course.programme.name ?? "",
      award: c.award ?? undefined,
      credits: design?.credits ?? c.batch?.course.credits,
      batch: c.batch?.code ?? "",
      issued: iso(c.issuedOn),
    },
  }
}

function findCert(db: Context["db"], number: string) {
  return db.certificate.findFirst({
    where: { number: { equals: number, mode: "insensitive" } },
    include,
  })
}

export async function certificateDetail(
  ctx: Context,
  number: string,
): Promise<CertificateDetail | null> {
  const scope = await ownScope(ctx)
  const c = await findCert(ctx.db, number)
  if (!c) return null
  if (scope && !scope.includes(c.studentId)) throw new AccessError("FORBIDDEN")
  return detailOf(c)
}

const reasonSchema = z.object({
  number: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(5, "Give a reason (at least 5 characters).")
    .max(255),
})

export async function cancelCertificateFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: reasonSchema,
      module: "certificates",
      permission: { module: "certificates", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "certificates",
        recordType: "certificate",
        recordId: input.number,
        summary: `Cancelled certificate ${input.number}: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const c = await tx.certificate.findFirst({
        where: { number: input.number },
        select: { id: true, status: true },
      })
      if (!c) throw new ActionError("This certificate no longer exists.")
      if (c.status !== "VALID")
        throw new ActionError("Only valid certificates can be cancelled.")
      await tx.certificate.update({
        where: { id: c.id },
        data: {
          status: "CANCELLED",
          cancelReason: input.reason,
          validKey: null,
        },
      })
      return { number: input.number }
    },
    raw,
  )
  if (result.ok) await notifyCertificate(ctx, result.data.number, "cancelled")
  return result
}

/**
 * Replaces a certificate with a corrected copy: today's name, template
 * wording and award for the same course.
 */
export async function reissueCertificateFor(ctx: Context, raw: unknown) {
  const award = await currentAward(ctx, raw)
  const result = await runAction(
    ctx,
    {
      input: reasonSchema,
      module: "certificates",
      permission: { module: "certificates", level: "full" },
      audit: (input, r: { number: string }) => ({
        action: "create",
        module: "certificates",
        recordType: "certificate",
        recordId: r.number,
        summary: `Re-issued ${input.number} as ${r.number}: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const old = await tx.certificate.findFirst({
        where: { number: input.number },
        include: {
          student: { select: { name: true } },
          template: true,
          batch: { select: { courseId: true } },
        },
      })
      if (!old) throw new ActionError("This certificate no longer exists.")
      if (old.status !== "VALID")
        throw new ActionError("Only valid certificates can be re-issued.")
      await tx.certificate.update({
        where: { id: old.id },
        data: {
          status: "REPLACED",
          cancelReason: input.reason,
          validKey: null,
        },
      })
      const number = await nextId(tx, ctx.tenantId, "certificate", {
        prefix: await certificatePrefix(tx, ctx.tenantId),
      })
      await tx.certificate.create({
        data: {
          tenantId: ctx.tenantId,
          number,
          templateId: old.templateId,
          studentId: old.studentId,
          batchId: old.batchId,
          studentName: old.student.name,
          course: old.course,
          award: award ? award.award : old.award,
          design: designOf(
            templateFromRow(old.template),
            award?.credits || undefined,
          ),
          issuedOn: new Date(`${campusToday()}T00:00:00Z`),
          issuedById: ctx.viewer!.membershipId,
          replacesId: old.id,
          validKey: old.batch
            ? validKeyOf(old.templateId, old.studentId, old.batch.courseId)
            : `${old.templateId}:${old.studentId}`,
        },
      })
      return { number }
    },
    raw,
  )
  if (result.ok) await notifyCertificate(ctx, result.data.number, "re-issued")
  return result
}

/** The award the student holds today in the certificate's course, if known. */
async function currentAward(ctx: Context, raw: unknown) {
  const number = reasonSchema.safeParse(raw).data?.number
  if (!number || !(await canDo(ctx, "certificates", "full"))) return null
  const c = await ctx.db.certificate.findFirst({
    where: { number },
    select: { studentId: true, batchId: true },
  })
  if (!c?.batchId) return null
  const [now] = await issueCandidates(ctx, {
    batchId: c.batchId,
    studentIds: [c.studentId],
  })
  // Results taken back since then leave the award as it was printed.
  return now?.award ? now : null
}

export type MyCertificates = {
  studentId: string
  name: string
  course: string
  certificates: CertificateDetail[]
  checks: { label: string; check: Check }[]
  ready: boolean
}

/** A student's own Valid certificates (a parent's children's), with what is still needed. */
export async function myCertificates(ctx: Context): Promise<MyCertificates[]> {
  const scope = await ownScope(ctx)
  if (!scope?.length) return []
  const [rows, candidates, template] = await Promise.all([
    ctx.db.certificate.findMany({
      where: { studentId: { in: scope }, status: "VALID" },
      orderBy: { issuedOn: "desc" },
      include,
    }),
    candidatesOf(ctx, scope),
    ctx.db.certificateTemplate.findFirst({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ])
  // Checks for each course; the certificates, whatever course, come once.
  const seen = new Set<string>()
  const shown = candidates.filter((c) => {
    const key = `${c.studentId}:${c.course}`
    return !seen.has(key) && seen.add(key)
  })
  const missing = scope.filter(
    (id) =>
      rows.some((r) => r.studentId === id) &&
      !shown.some((c) => c.studentId === id),
  )
  const left = missing.map((id): MyCertificates => ({
    studentId: id,
    name: rows.find((r) => r.studentId === id)!.studentName,
    course: "",
    certificates: rows.filter((r) => r.studentId === id).map(detailOf),
    checks: [],
    ready: false,
  }))
  const studying = shown.map((c, i): MyCertificates => {
    const checks = [
      {
        label: "All units passed",
        check: c.results,
        need: template?.needResults ?? true,
      },
      {
        label: "Attendance",
        check: c.attendance,
        need: template?.needAttendance ?? true,
      },
      { label: "Fees", check: c.fees, need: template?.needFees ?? true },
    ]
    return {
      studentId: c.studentId,
      name: c.name,
      course: c.course,
      certificates:
        shown.findIndex((x) => x.studentId === c.studentId) === i
          ? rows.filter((r) => r.studentId === c.studentId).map(detailOf)
          : [],
      checks: checks.map(({ label, check }) => ({ label, check })),
      ready: checks.every((x) => !x.need || x.check.ok),
    }
  })
  return [...studying, ...left]
}

/** Eligibility checks for the viewer's own students, on every batch they hold. */
async function candidatesOf(ctx: Context, ids: string[]): Promise<Candidate[]> {
  const places = await ctx.db.enrolment.findMany({
    where: { studentId: { in: ids }, status: { not: "CANCELLED" } },
    select: { batchId: true },
    distinct: ["batchId"],
  })
  const out: Candidate[] = []
  for (const p of places)
    out.push(
      ...(await issueCandidates(ctx, { batchId: p.batchId, studentIds: ids })),
    )
  return out
}

export type VerifyResult = {
  number: string
  studentName: string
  studentNo: string
  course: string
  award?: string
  issuedOn: string
  status: CertificateStatus
  replacedBy?: string
}

/** Public check behind the QR code: no sign-in, scoped to this institute. */
export async function verifyCertificate(
  ctx: Context,
  number: string,
): Promise<VerifyResult | null> {
  const c = await ctx.db.certificate.findFirst({
    where: { number: { equals: number.trim(), mode: "insensitive" } },
    select: {
      number: true,
      studentName: true,
      course: true,
      award: true,
      issuedOn: true,
      status: true,
      student: { select: { studentNo: true } },
      replacedBy: { select: { number: true } },
    },
  })
  if (!c) return null
  return {
    number: c.number,
    studentName: c.studentName,
    studentNo: c.student.studentNo,
    course: c.course,
    award: c.award ?? undefined,
    issuedOn: iso(c.issuedOn),
    status: certificateStatusFromDb[c.status],
    replacedBy: c.replacedBy?.number,
  }
}
