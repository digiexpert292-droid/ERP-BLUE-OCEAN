import "server-only"
import { studentStage, type StudentStage } from "@/lib/student-stage"
import { format } from "date-fns"
import { z } from "zod"
import { batchStatusOn } from "@/lib/academic-rules"
import { campusToday } from "@/lib/time"
import { studentUpdateSchema } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { studentStatusLabel, type StudentStatusLabel } from "./students"
import {
  assertLoginEmailFree,
  hasLogin,
  loginPhone,
  syncLogin,
} from "@/server/people/logins"

// Student profile: the record, its enrolments, guardians, documents and staff
// notes; Edit details and Add note. Permission row: "students".

const fromStatus = {
  Enrolled: "ENROLLED",
  Active: "ACTIVE",
  "On hold": "ON_HOLD",
  Completed: "COMPLETED",
  Withdrawn: "WITHDRAWN",
} as const
const enrolmentStatus = {
  PENDING_PAYMENT: "Awaiting payment",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const
const modeLabel = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  BLENDED: "Blended",
} as const
const documentStatus = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
} as const

const isoDay = (d: Date) => d.toISOString().slice(0, 10)
/** "21 Sep 2026" for a calendar day stored at UTC midnight. */
const dayLabel = (d: Date) =>
  format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    "dd MMM yyyy",
  )
/** "21 Sep 2026" for a moment, in campus time. */
const dateLabel = (d: Date) => dayLabel(new Date(campusToday(d)))

const loginStatus = {
  ACTIVE: "Active",
  INVITED: "Invited",
  DEACTIVATED: "Deactivated",
} as const

export type StudentEnrolment = {
  id: string
  date: string
  status: string
  batch: {
    id: string
    code: string
    intake: string
    mode: string
    start: string
    end: string
    status: string
    room: string
    trainers: string
  }
  course: {
    name: string
    units: number
    programme: { name: string; level: number; equivalent: string }
  }
}

export type StudentProfile = {
  id: string
  studentNo: string
  name: string
  fatherName: string
  gender: "Male" | "Female"
  /** ISO date, for the edit form. */
  dob: string
  dobLabel: string
  cnic: string
  phone: string
  email: string
  address: string
  city: string
  country: string
  /** The status the office can set (Edit details). */
  status: StudentStatusLabel
  /** Where they are in the workflow, e.g. "Awaiting payment". */
  stage: StudentStage
  joined: string
  /** Newest first; the first one still holding a seat is the current one. */
  enrolments: StudentEnrolment[]
  current: StudentEnrolment | null
  guardians: {
    id: string
    name: string
    relation: string
    phone: string
    email: string
    portalAccess: boolean
  }[]
  documents: { id: string; title: string; status: string }[]
  /** The student portal login, or null if none was given yet. */
  login: { userId: string; status: "Active" | "Invited" | "Deactivated" } | null
  notes: { id: string; author: string; date: string; text: string }[]
  /** Newest first. */
  timeline: TimelineEvent[]
}

export type TimelineEvent = {
  type: "enrolment" | "note" | "document" | "joined"
  title: string
  detail: string
  date: string
}

export async function getStudent(
  ctx: Context,
  id: string,
): Promise<StudentProfile | null> {
  await requirePermission(ctx, "students", "view")
  const s = await ctx.db.student.findFirst({
    where: { id },
    include: {
      enrolments: {
        orderBy: { enrolledOn: "desc" },
        include: {
          batch: {
            include: {
              intake: { select: { name: true } },
              room: { select: { name: true } },
              trainers: {
                orderBy: { isMain: "desc" },
                select: { trainer: { select: { name: true } } },
              },
              course: {
                select: {
                  name: true,
                  units: true,
                  programme: {
                    select: { name: true, level: true, equivalent: true },
                  },
                },
              },
            },
          },
        },
      },
      guardians: {
        orderBy: { isPrimary: "desc" },
        include: { guardian: true },
      },
      documents: { orderBy: { uploadedAt: "desc" } },
      user: { select: { id: true, status: true } },
      staffNotes: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { name: true } } },
      },
    },
  })
  if (!s) return null

  const timeline = [
    ...s.enrolments.map((e) => ({
      at: e.enrolledOn,
      type: "enrolment" as const,
      title: `Enrolled in ${e.batch.code}`,
      detail: e.batch.course.name,
    })),
    ...s.staffNotes.map((n) => ({
      at: n.createdAt,
      type: "note" as const,
      title: "Note added",
      detail: n.body.length > 120 ? `${n.body.slice(0, 117)}…` : n.body,
    })),
    ...s.documents.map((d) => ({
      at: d.uploadedAt,
      type: "document" as const,
      title: "Document added",
      detail: d.title,
    })),
    {
      at: s.createdAt,
      type: "joined" as const,
      title: "Student added",
      detail: `Student ID ${s.studentNo}`,
    },
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .map(({ at, ...e }) => ({ ...e, date: dateLabel(at) }))

  const today = campusToday()
  const enrolments: StudentEnrolment[] = s.enrolments.map((e) => ({
    id: e.id,
    date: dateLabel(e.enrolledOn),
    status: enrolmentStatus[e.status],
    batch: {
      id: e.batch.id,
      code: e.batch.code,
      intake: e.batch.intake.name,
      mode: modeLabel[e.batch.mode],
      start: dayLabel(e.batch.startDate),
      end: dayLabel(e.batch.endDate),
      status: batchStatusOn(
        isoDay(e.batch.startDate),
        isoDay(e.batch.endDate),
        today,
      ),
      room: e.batch.room?.name ?? "—",
      trainers: e.batch.trainers.map((t) => t.trainer.name).join(", "),
    },
    course: {
      name: e.batch.course.name,
      units: (e.batch.course.units as string[]).length,
      programme: e.batch.course.programme,
    },
  }))

  return {
    id: s.id,
    studentNo: s.studentNo,
    name: s.name,
    fatherName: s.fatherName,
    gender: s.gender === "MALE" ? "Male" : "Female",
    dob: isoDay(s.dateOfBirth),
    dobLabel: dayLabel(s.dateOfBirth),
    cnic: s.idNumber,
    phone: s.phone,
    email: s.email,
    address: s.address,
    city: s.city,
    country: s.country,
    status: studentStatusLabel[s.status],
    stage: studentStage(
      s.status,
      s.enrolments.map((e) => e.status),
    ),
    joined: dateLabel(s.createdAt),
    enrolments,
    current: enrolments.find((e) => e.status !== "Cancelled") ?? null,
    guardians: s.guardians.map((g) => ({
      id: g.guardian.id,
      name: g.guardian.name,
      relation: g.relation,
      phone: g.guardian.phone,
      email: g.guardian.email ?? "",
      portalAccess: g.portalAccess,
    })),
    documents: s.documents.map((d) => ({
      id: d.id,
      title: d.title,
      status: documentStatus[d.status],
    })),
    login:
      s.user && hasLogin(s.user)
        ? { userId: s.user.id, status: loginStatus[s.user.status] }
        : null,
    notes: s.staffNotes.map((n) => ({
      id: n.id,
      author: n.author?.name ?? "Former staff",
      date: dateLabel(n.createdAt),
      text: n.body,
    })),
    timeline,
  }
}

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

const notFound = () => new ActionError("This student no longer exists.")

export function updateStudentFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; studentNo: string }>> {
  return runAction(
    ctx,
    {
      input: studentUpdateSchema,
      module: "core",
      permission: { module: "students", level: "full" },
      audit: (input, s) => ({
        action: "update",
        module: "students",
        recordType: "student",
        recordId: s.id,
        summary: `Student updated: ${s.studentNo} ${input.name}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const current = await tx.student.findFirst({
        where: { id: input.id },
        select: { id: true, userId: true, email: true },
      })
      if (!current) throw notFound()
      const [sameEmail, sameId] = await Promise.all([
        tx.student.findFirst({
          where: {
            id: { not: input.id },
            email: { equals: input.email, mode: "insensitive" },
          },
          select: { id: true },
        }),
        tx.student.findFirst({
          where: { id: { not: input.id }, idNumber: input.cnic },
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

      if (input.email.toLowerCase() !== current.email.toLowerCase())
        await assertLoginEmailFree(tx, input.email, current.userId)

      const saved = await tx.student.update({
        where: { id: input.id },
        data: {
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
          status: fromStatus[input.status],
        },
        select: { id: true, studentNo: true },
      })
      // The portal login follows the record; a withdrawn student can't sign in.
      if (current.userId) {
        await syncLogin(tx, current.userId, {
          name: input.name,
          email: input.email.toLowerCase(),
          phone: await loginPhone(tx, input.phone, current.userId),
          inactive: input.status === "Withdrawn",
        })
      }
      return saved
    },
    raw,
  )
}

export const noteSchema = z.object({
  studentId: z.string().min(1),
  body: z.string().trim().min(1, "Write the note.").max(2000),
})

export function addStudentNoteFor(
  ctx: Context,
  raw: unknown,
): Promise<
  ActionResult<{ id: string; author: string; date: string; text: string }>
> {
  return runAction(
    ctx,
    {
      input: noteSchema,
      module: "core",
      permission: { module: "students", level: "view" },
      audit: (input, n) => ({
        action: "create",
        module: "students",
        recordType: "student_note",
        recordId: n.id,
        summary: "Note added to a student",
      }),
    },
    async ({ tx }, input) => {
      const student = await tx.student.findFirst({
        where: { id: input.studentId },
        select: { id: true },
      })
      if (!student) throw notFound()
      const note = await tx.studentNote.create({
        data: {
          tenantId: ctx.tenantId,
          studentId: input.studentId,
          authorId: ctx.viewer?.membershipId ?? null,
          body: input.body,
        },
      })
      return {
        id: note.id,
        author: ctx.viewer?.name ?? "Staff",
        date: dateLabel(note.createdAt),
        text: note.body,
      }
    },
    raw,
  )
}

export const studentLoginSchema = z.object({ studentId: z.string().min(1) })

/**
 * Gives a student a portal login (Invited), or finds the one still waiting
 * for its password, so the office can send the invite link. The student sets
 * a password from it and signs in with their email.
 */
export function giveStudentLoginFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ userId: string; name: string }>> {
  return runAction(
    ctx,
    {
      input: studentLoginSchema,
      module: "core",
      permission: { module: "students", level: "full" },
      audit: (input, login) => ({
        action: "create",
        module: "students",
        recordType: "student",
        recordId: input.studentId,
        summary: `Student portal invite: ${login.name}`,
      }),
    },
    async ({ tx }, { studentId }) => {
      const student = await tx.student.findFirst({
        where: { id: studentId },
        select: {
          name: true,
          email: true,
          phone: true,
          status: true,
          user: { select: { id: true, status: true } },
        },
      })
      if (!student) throw notFound()
      if (student.user?.status === "INVITED")
        return { userId: student.user.id, name: student.name }
      if (student.user)
        throw new ActionError(
          student.user.status === "ACTIVE"
            ? "This student already signs in. They can use Forgot password."
            : "This student's login is switched off.",
        )
      if (student.status === "WITHDRAWN")
        throw new ActionError("A withdrawn student can't get a portal login.")
      await assertLoginEmailFree(tx, student.email)
      const role = await tx.role.findFirstOrThrow({
        where: { key: "student" },
        select: { id: true },
      })
      const login = await tx.user.create({
        data: {
          tenantId: ctx.tenantId,
          name: student.name,
          email: student.email,
          phone: await loginPhone(tx, student.phone),
          status: "INVITED",
          roleId: role.id,
        },
        select: { id: true },
      })
      await tx.student.update({
        where: { id: studentId },
        data: { userId: login.id },
      })
      return { userId: login.id, name: student.name }
    },
    raw,
  )
}
