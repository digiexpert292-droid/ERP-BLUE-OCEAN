import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { deletePerson } from "@/server/people/delete-person"
import { studentStage, type StudentStage } from "@/lib/student-stage"
import type { Currency } from "@/lib/format"
import type { TenantSettings } from "@/lib/tenancy"
import { studentSchema, type StudentFormValues } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo, requirePermission } from "@/server/guards/guards"
import { canReadFees } from "@/server/modules/fees/access"
import { planChoice, planChoiceSelect } from "@/server/modules/fees/plans"
import { feeSummaries } from "@/server/modules/fees/stats"
import { studentRates } from "@/server/modules/schedule/attendance-stats"
import { nextId } from "@/server/ids/next-id"
import {
  enrolInBatch,
  invoiceEnrolment,
  notFinished,
  openBatchOrThrow,
  seated,
} from "@/server/modules/enrolments/enrolments"
import { assertLoginEmailFree } from "@/server/people/logins"
import {
  linkStudent,
  setParentLogin,
  type ParentLogin,
} from "@/server/modules/guardians/guardians"

// Students: the list and Add student. Permission row: "students"
// (Students & enrolment) — front desk may add, trainers may not.

export type StudentStatusLabel =
  "Enrolled" | "Active" | "On hold" | "Completed" | "Withdrawn"

export const studentStatusLabel = {
  ENROLLED: "Enrolled",
  ACTIVE: "Active",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  WITHDRAWN: "Withdrawn",
} as const satisfies Record<string, StudentStatusLabel>

export type StudentListRow = {
  id: string
  studentNo: string
  name: string
  phone: string
  programme: string
  batch: string
  intake: string
  /** 0 until attendance is recorded. */
  /** null until a class is marked. */
  attendance: number | null
  /** "—" for viewers without fee access. */
  feeStatus: string
  balance: number
  currency: Currency
  /** Where they are in the workflow (see studentStage). */
  status: StudentStage
}

export async function listStudents(ctx: Context): Promise<StudentListRow[]> {
  await requirePermission(ctx, "students", "view")
  const rows = await ctx.db.student.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      enrolments: {
        orderBy: { enrolledOn: "desc" },
        select: {
          status: true,
          batch: {
            select: {
              code: true,
              intake: { select: { name: true } },
              course: {
                select: { programme: { select: { shortName: true } } },
              },
            },
          },
        },
      },
    },
  })
  // Attendance only for viewers with attendance access (accounts may not).
  const rates = (await canDo(ctx, "attendance", "view"))
    ? await studentRates(ctx)
    : new Map<string, number | null>()
  // Fee status only for viewers who may read every student's fees.
  const fees = (await canReadFees(ctx)) ? await feeSummaries(ctx) : null
  return rows.map((s) => {
    const fee = fees?.get(s.id)
    const batch = s.enrolments.find((e) => e.status !== "CANCELLED")?.batch
    return {
      id: s.id,
      studentNo: s.studentNo,
      name: s.name,
      phone: s.phone,
      programme: batch?.course.programme.shortName ?? "—",
      batch: batch?.code ?? "Not enrolled",
      intake: batch?.intake.name ?? "",
      attendance: rates.get(s.id) ?? null,
      feeStatus: fees ? (fee?.status ?? "No fees") : "—",
      balance: fee?.balance ?? 0,
      currency: fee?.currency ?? "PKR",
      status: studentStage(
        s.status,
        s.enrolments.map((e) => e.status),
      ),
    }
  })
}

export type OpenBatch = Awaited<ReturnType<typeof openBatches>>[number]

/** Batches a new student can join (not finished, with a free seat) and their course's fee plans. */
export async function openBatches(ctx: Context) {
  await requirePermission(ctx, "students", "view")
  const rows = await ctx.db.batch.findMany({
    where: notFinished(),
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      courseId: true,
      capacity: true,
      course: {
        select: {
          name: true,
          feePlans: {
            where: { active: true },
            orderBy: { name: "asc" },
            select: planChoiceSelect,
          },
        },
      },
      intake: { select: { name: true } },
      _count: { select: { enrolments: { where: seated } } },
    },
  })
  return rows
    .filter((b) => b._count.enrolments < b.capacity)
    .map((b) => ({
      id: b.id,
      courseId: b.courseId,
      course: b.course.name,
      label: `${b.code} · ${b.intake.name} · ${b.capacity - b._count.enrolments} seats left`,
      plans: b.course.feePlans.map(planChoice),
    }))
}

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

type NewStudent = {
  id: string
  studentNo: string
  /** The parent's new login, when it still needs an invite link. */
  parentLogin: ParentLogin | null
}

export function createStudentFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<NewStudent>> {
  return runAction(
    ctx,
    {
      input: studentSchema,
      module: "core",
      permission: { module: "students", level: "full" },
      audit: (input, s) => ({
        action: "create",
        module: "students",
        recordType: "student",
        recordId: s.id,
        summary: `Student added: ${s.studentNo} ${input.name}`,
      }),
    },
    ({ tx }, input) => insertStudent(tx, ctx, input),
    raw,
  )
}

/**
 * Saves one new student inside the caller's transaction: duplicate checks,
 * the next student ID, the optional guardian, and the optional batch with
 * its fee invoice. Used by Add student and by the CSV import.
 */
export async function insertStudent(
  tx: TenantTx,
  ctx: Context,
  input: StudentFormValues,
): Promise<NewStudent> {
  const { tenantId } = ctx
  const [sameEmail, sameId] = await Promise.all([
    tx.student.findFirst({
      where: { email: { equals: input.email, mode: "insensitive" } },
      select: { id: true },
    }),
    tx.student.findFirst({
      where: { idNumber: input.cnic },
      select: { id: true },
    }),
  ])
  if (sameEmail)
    throw fieldError("email", "A student with this email already exists.")
  if (sameId)
    throw fieldError(
      "cnic",
      "A student with this CNIC / passport already exists.",
    )
  // The student's own portal login will need this email to itself.
  await assertLoginEmailFree(tx, input.email)
  if (
    input.parentPortal &&
    input.guardianEmail.toLowerCase() === input.email.toLowerCase()
  )
    throw fieldError(
      "guardianEmail",
      "The parent's login needs a different email from the student's.",
    )

  // Check the batch first, so a full batch does not use up a student ID.
  const batch = input.batchId
    ? await openBatchOrThrow(tx, input.batchId, input.courseId || undefined)
    : null

  const tenant = await tx.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { settings: true },
  })
  const prefix = (tenant.settings as TenantSettings).studentIdPrefix ?? ""
  const studentNo = await nextId(tx, tenantId, "student", { prefix })

  const student = await tx.student.create({
    data: {
      tenantId: tenantId,
      studentNo,
      name: input.name,
      fatherName: input.fatherName,
      gender: input.gender === "Male" ? "MALE" : "FEMALE",
      dateOfBirth: new Date(input.dob),
      idNumber: input.cnic,
      phone: input.phone,
      email: input.email.toLowerCase(),
      address: input.address,
      city: input.city,
      country: input.country,
      notes: input.notes?.trim() || null,
      status: "ENROLLED",
    },
    select: { id: true, studentNo: true },
  })

  let parentLogin: ParentLogin | null = null
  if (input.guardianName) {
    // A parent already on file (e.g. a sibling's) is linked, not added twice.
    const guardian =
      (await tx.guardian.findFirst({
        where: { phone: input.guardianPhone },
        select: { id: true },
      })) ??
      (await tx.guardian.create({
        data: {
          tenantId: tenantId,
          name: input.guardianName,
          phone: input.guardianPhone,
          email: input.guardianEmail.toLowerCase() || null,
        },
        select: { id: true },
      }))
    await linkStudent(tx, tenantId, {
      guardianId: guardian.id,
      studentId: student.id,
      relation: input.guardianRelation || "Guardian",
    })
    if (input.parentPortal)
      parentLogin = await setParentLogin(tx, tenantId, guardian.id, true)
  }

  if (batch) {
    const enrolment = await enrolInBatch(tx, tenantId, student.id, batch.id)
    await invoiceEnrolment(
      tx,
      ctx,
      enrolment.id,
      batch.courseId,
      input.feePlanId,
    )
  }
  return { ...student, parentLogin }
}

/** Deletes a student added by mistake; anyone with history is refused. */
export const deleteStudentFor = adminDelete(
  {
    module: "core",
    permission: "students",
    recordType: "student",
    what: "Student",
  },
  async (ctx, id) => {
    const found = await ctx.tx.student.findFirst({
      where: { id },
      select: { id: true, name: true, userId: true, studentNo: true },
    })
    if (!found) throw new ActionError("This student no longer exists.")
    await deletePerson(ctx, found, {
      instead: "Edit them and set the status to Withdrawn instead.",
      remove: () => ctx.tx.student.delete({ where: { id } }),
    })
    return `${found.name} (${found.studentNo})`
  },
)
