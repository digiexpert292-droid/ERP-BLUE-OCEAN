import "server-only"
import { attendanceRate, type Mark } from "@/lib/schedule-rules"
import {
  addDays,
  campusClock,
  campusInstant,
  campusToday,
  startOfWeek,
} from "@/lib/time"
import type { Context } from "@/server/context/context"
import { inScope, ownBatchIds } from "./scope"

// Attendance numbers for the attendance page, profiles, lists, batches and
// portals. Rates follow attendanceRate (present + late over present + late +
// absent); cancelled classes have no marks, so they count for nobody. Every
// query stays inside the viewer's batches (ownBatchIds, "attendance").

/** Plan default warning limit (%). */
export const LOW_ATTENDANCE_LIMIT = 75

const markLabel = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
  EXCUSED: "Excused",
} as const

type MarkRow = {
  studentId: string
  sessionId: string
  mark: Mark
  batchId: string
  startsAt: Date
  topic: string
  online: boolean
  room: string | null
  notes: string | null
  recordingUrl: string | null
}

async function marks(
  ctx: Context,
  filter: {
    studentIds?: string[]
    batchIds?: string[]
    from?: Date
    to?: Date
  } = {},
): Promise<MarkRow[]> {
  const scope = await ownBatchIds(ctx, "attendance")
  const batchIds =
    filter.batchIds && scope
      ? filter.batchIds.filter((id) => scope.includes(id))
      : (filter.batchIds ?? scope)
  const rows = await ctx.db.attendance.findMany({
    where: {
      studentId: filter.studentIds ? { in: filter.studentIds } : undefined,
      session: {
        status: { not: "CANCELLED" },
        batchId: inScope(batchIds),
        startsAt:
          filter.from || filter.to
            ? { gte: filter.from, lt: filter.to }
            : undefined,
      },
    },
    select: {
      studentId: true,
      sessionId: true,
      mark: true,
      session: {
        select: {
          batchId: true,
          startsAt: true,
          topic: true,
          notes: true,
          recordingUrl: true,
          joinUrl: true,
          room: { select: { name: true, type: true } },
        },
      },
    },
    orderBy: { session: { startsAt: "desc" } },
  })
  return rows.map((r) => ({
    studentId: r.studentId,
    sessionId: r.sessionId,
    mark: markLabel[r.mark],
    batchId: r.session.batchId,
    startsAt: r.session.startsAt,
    topic: r.session.topic,
    ...heldIn(r.session),
    notes: r.session.notes,
    recordingUrl: r.session.recordingUrl,
  }))
}

/** A class with its own meeting link was online, whatever room it was booked in. */
function heldIn(s: {
  joinUrl: string | null
  room: { name: string; type: "PHYSICAL" | "ONLINE" } | null
}) {
  const onlineRoom = s.room?.type === "ONLINE"
  const online = onlineRoom || !!s.joinUrl
  return { online, room: online && !onlineRoom ? null : (s.room?.name ?? null) }
}

const groupBy = <T>(rows: T[], key: (r: T) => string) => {
  const map = new Map<string, T[]>()
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r])
  return map
}

/** Attendance % per student (null until a counted mark exists). */
export async function studentRates(
  ctx: Context,
  studentIds?: string[],
): Promise<Map<string, number | null>> {
  const byStudent = groupBy(
    await marks(ctx, { studentIds }),
    (r) => r.studentId,
  )
  return new Map(
    [...byStudent].map(([id, rows]) => [
      id,
      attendanceRate(rows.map((r) => r.mark)),
    ]),
  )
}

/** Attendance % and number of marked classes per batch. */
export async function batchRates(
  ctx: Context,
  batchIds?: string[],
): Promise<Map<string, { rate: number | null; sessions: number }>> {
  const byBatch = groupBy(await marks(ctx, { batchIds }), (r) => r.batchId)
  return new Map(
    [...byBatch].map(([id, rows]) => [
      id,
      {
        rate: attendanceRate(rows.map((r) => r.mark)),
        sessions: new Set(rows.map((r) => r.sessionId)).size,
      },
    ]),
  )
}

export type StudentAttendance = {
  rate: number | null
  counts: Record<Mark, number>
  rows: {
    date: string
    time: string
    topic: string
    mark: Mark
    /** Held online (online room or own meeting link); otherwise in person. */
    online: boolean
    room: string | null
    notes: string | null
    recordingUrl: string | null
  }[]
}

/** One student's marks, newest first, with counts and the rate. */
export async function studentAttendance(
  ctx: Context,
  studentId: string,
): Promise<StudentAttendance> {
  const rows = await marks(ctx, { studentIds: [studentId] })
  const counts: Record<Mark, number> = {
    Present: 0,
    Late: 0,
    Absent: 0,
    Excused: 0,
  }
  for (const r of rows) counts[r.mark]++
  return {
    rate: attendanceRate(rows.map((r) => r.mark)),
    counts,
    rows: rows.map((r) => {
      const at = campusClock(r.startsAt)
      return {
        date: at.date,
        time: at.time,
        topic: r.topic,
        mark: r.mark,
        online: r.online,
        room: r.room,
        notes: r.notes,
        recordingUrl: r.recordingUrl,
      }
    }),
  }
}

export type LowAttendanceRow = {
  id: string
  studentNo: string
  name: string
  batch: string
  rate: number
  guardian: string
}

/** Students (not withdrawn) whose attendance is below the limit, lowest first. */
export async function lowAttendance(
  ctx: Context,
  limit = LOW_ATTENDANCE_LIMIT,
): Promise<LowAttendanceRow[]> {
  const rates = await studentRates(ctx)
  const below = [...rates]
    .filter(([, r]) => r !== null && r < limit)
    .map(([id]) => id)
  if (!below.length) return []
  const students = await ctx.db.student.findMany({
    where: { id: { in: below }, status: { not: "WITHDRAWN" } },
    select: {
      id: true,
      studentNo: true,
      name: true,
      enrolments: {
        where: { status: { not: "CANCELLED" } },
        orderBy: { enrolledOn: "desc" },
        take: 1,
        select: { batch: { select: { code: true } } },
      },
      guardians: {
        orderBy: { isPrimary: "desc" },
        take: 1,
        select: { guardian: { select: { name: true } } },
      },
    },
  })
  return students
    .map((s) => ({
      id: s.id,
      studentNo: s.studentNo,
      name: s.name,
      batch: s.enrolments[0]?.batch.code ?? "—",
      rate: rates.get(s.id)!,
      guardian: s.guardians[0]?.guardian.name ?? "—",
    }))
    .sort((a, b) => a.rate - b.rate)
}

export type AttendanceOverview = {
  overall: number | null
  classesMarked: number
  absencesThisWeek: number
  batches: {
    id: string
    code: string
    course: string
    programme: string
    students: number
    rate: number | null
    sessions: number
  }[]
}

/** The Attendance page: unfinished batches with their rates, and this week's absences. */
export async function attendanceOverview(
  ctx: Context,
): Promise<AttendanceOverview> {
  const scope = await ownBatchIds(ctx, "attendance")
  const today = campusToday()
  const weekStart = startOfWeek(today)
  const [all, batches, week] = await Promise.all([
    marks(ctx),
    ctx.db.batch.findMany({
      where: { id: inScope(scope), endDate: { gte: new Date(today) } },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        course: {
          select: { name: true, programme: { select: { shortName: true } } },
        },
        _count: {
          select: { enrolments: { where: { status: { not: "CANCELLED" } } } },
        },
      },
    }),
    marks(ctx, {
      from: campusInstant(weekStart, "00:00"),
      to: campusInstant(addDays(weekStart, 7), "00:00"),
    }),
  ])
  const byBatch = groupBy(all, (r) => r.batchId)
  return {
    overall: attendanceRate(all.map((r) => r.mark)),
    classesMarked: new Set(all.map((r) => r.sessionId)).size,
    absencesThisWeek: week.filter((r) => r.mark === "Absent").length,
    batches: batches.map((b) => {
      const rows = byBatch.get(b.id) ?? []
      return {
        id: b.id,
        code: b.code,
        course: b.course.name,
        programme: b.course.programme.shortName,
        students: b._count.enrolments,
        rate: attendanceRate(rows.map((r) => r.mark)),
        sessions: new Set(rows.map((r) => r.sessionId)).size,
      }
    }),
  }
}

/** The signed-in student's own record id (student portal). */
export async function ownStudentId(ctx: Context): Promise<string | null> {
  if (ctx.viewer?.role !== "student") return null
  const s = await ctx.db.student.findFirst({
    where: { userId: ctx.viewer.membershipId },
    select: { id: true },
  })
  return s?.id ?? null
}

export type AttendanceSummary = {
  /** Overall rate (null until a class is marked). */
  overall: number | null
  /** Students below the warning limit. */
  low: number
  byProgramme: { programme: string; attendance: number }[]
}

/** Dashboard attendance: overall, below-limit count and the rate per programme. */
export async function attendanceSummary(
  ctx: Context,
): Promise<AttendanceSummary> {
  const all = await marks(ctx)
  const batchIds = [...new Set(all.map((r) => r.batchId))]
  const batches = batchIds.length
    ? await ctx.db.batch.findMany({
        where: { id: { in: batchIds } },
        select: {
          id: true,
          course: { select: { programme: { select: { shortName: true } } } },
        },
      })
    : []
  const programmeOf = new Map(
    batches.map((b) => [b.id, b.course.programme.shortName]),
  )
  const byProgramme = groupBy(all, (r) => programmeOf.get(r.batchId) ?? "—")
  const byStudent = groupBy(all, (r) => r.studentId)
  const low = [...byStudent.values()].filter((rows) => {
    const rate = attendanceRate(rows.map((r) => r.mark))
    return rate !== null && rate < LOW_ATTENDANCE_LIMIT
  }).length
  return {
    overall: attendanceRate(all.map((r) => r.mark)),
    low,
    byProgramme: [...byProgramme]
      .map(([programme, rows]) => ({
        programme,
        attendance: attendanceRate(rows.map((r) => r.mark)) ?? 0,
      }))
      .sort((a, b) => a.programme.localeCompare(b.programme)),
  }
}
