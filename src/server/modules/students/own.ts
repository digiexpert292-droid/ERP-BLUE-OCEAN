import "server-only"
import type { Context } from "@/server/context/context"

// Portal headings: a student's name and current batch, for the student
// themself or a parent's linked children (portal access on).

export type OwnStudent = {
  id: string
  name: string
  studentNo: string
  /** Latest place that is not cancelled, or null before the first enrolment. */
  batch: { id: string; code: string; programme: string; intake: string } | null
}

const headingSelect = {
  id: true,
  name: true,
  studentNo: true,
  enrolments: {
    where: { status: { not: "CANCELLED" as const } },
    orderBy: { enrolledOn: "desc" as const },
    take: 1,
    select: {
      batch: {
        select: {
          id: true,
          code: true,
          intake: { select: { name: true } },
          course: { select: { programme: { select: { shortName: true } } } },
        },
      },
    },
  },
}

type HeadingRow = {
  id: string
  name: string
  studentNo: string
  enrolments: {
    batch: {
      id: string
      code: string
      intake: { name: string }
      course: { programme: { shortName: string } }
    }
  }[]
}

const toOwn = (row: HeadingRow): OwnStudent => {
  const batch = row.enrolments[0]?.batch
  return {
    id: row.id,
    name: row.name,
    studentNo: row.studentNo,
    batch: batch
      ? {
          id: batch.id,
          code: batch.code,
          programme: batch.course.programme.shortName,
          intake: batch.intake.name,
        }
      : null,
  }
}

/** The signed-in student, or null for anyone else. */
export async function ownStudent(ctx: Context): Promise<OwnStudent | null> {
  if (ctx.viewer?.role !== "student") return null
  const row = await ctx.db.student.findFirst({
    where: { userId: ctx.viewer.membershipId },
    select: headingSelect,
  })
  return row ? toOwn(row) : null
}

/** The signed-in parent's children with portal access, by name. */
export async function ownChildren(ctx: Context): Promise<OwnStudent[]> {
  if (ctx.viewer?.role !== "parent") return []
  const rows = await ctx.db.student.findMany({
    where: {
      guardians: {
        some: {
          portalAccess: true,
          guardian: { userId: ctx.viewer.membershipId },
        },
      },
    },
    orderBy: { name: "asc" },
    select: headingSelect,
  })
  return rows.map(toOwn)
}
