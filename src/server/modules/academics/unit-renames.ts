import "server-only"
import { countOf } from "@/lib/format"
import { ActionError } from "@/server/actions/define-action"
import type { TenantTx } from "@/server/db/tenant-scope"

// Lessons, questions, assignments, marks, exams and syllabus topics hold
// their unit by name. When a course's units change, a renamed unit takes its
// work along, and a unit that still holds work cannot be dropped.

/** Work held under a unit, in words ("3 lessons, 1 exam"), or "" for none. */
async function workIn(tx: TenantTx, courseId: string, unit: string) {
  const ofBatch = { unit, batch: { courseId } }
  const [lessons, questions, topics, assignments, sheets, exams, results] =
    await Promise.all([
      tx.lesson.count({ where: { courseId, module: unit } }),
      tx.question.count({ where: { courseId, unit } }),
      tx.syllabusTopic.count({ where: { courseId, unit } }),
      tx.assignment.count({ where: ofBatch }),
      tx.unitMarkSheet.count({ where: ofBatch }),
      tx.exam.count({ where: ofBatch }),
      tx.resultSheet.count({ where: ofBatch }),
    ])
  return [
    lessons && countOf(lessons, "lesson"),
    questions && countOf(questions, "question"),
    topics && countOf(topics, "syllabus topic"),
    assignments && countOf(assignments, "assignment"),
    sheets && countOf(sheets, "mark sheet"),
    exams && countOf(exams, "exam"),
    results && countOf(results, "result sheet"),
  ]
    .filter(Boolean)
    .join(", ")
}

async function rename(
  tx: TenantTx,
  courseId: string,
  from: string,
  to: string,
) {
  const batches = await tx.batch.findMany({
    where: { courseId },
    select: { id: true },
  })
  const batchId = { in: batches.map((b) => b.id) }
  // One mark sheet and one result sheet per batch and unit: old records
  // already under the new name cannot be merged with these.
  const both = { batchId, unit: { in: [from, to] } }
  const [sheets, results] = await Promise.all([
    tx.unitMarkSheet.groupBy({
      by: ["batchId"],
      where: both,
      _count: { _all: true },
    }),
    tx.resultSheet.groupBy({
      by: ["batchId", "attempt"],
      where: both,
      _count: { _all: true },
    }),
  ])
  if ([...sheets, ...results].some((g) => g._count._all > 1))
    throw new ActionError(
      `“${to}” already has older marks of its own, so “${from}” cannot take this name. Choose a slightly different name.`,
    )

  const last = await tx.lesson.aggregate({
    where: { courseId, module: to },
    _max: { position: true },
  })
  await Promise.all([
    tx.lesson.updateMany({
      where: { courseId, module: from },
      data: {
        module: to,
        ...(last._max.position
          ? { position: { increment: last._max.position } }
          : {}),
      },
    }),
    tx.question.updateMany({
      where: { courseId, unit: from },
      data: { unit: to },
    }),
    tx.syllabusTopic.updateMany({
      where: { courseId, unit: from },
      data: { unit: to },
    }),
    tx.assignment.updateMany({
      where: { batchId, unit: from },
      data: { unit: to },
    }),
    tx.exam.updateMany({ where: { batchId, unit: from }, data: { unit: to } }),
    tx.resultSheet.updateMany({
      where: { batchId, unit: from },
      data: { unit: to },
    }),
    // The gradebook names a unit's marks after the unit.
    tx.unitMarkSheet
      .findMany({ where: { batchId, unit: from }, select: { id: true } })
      .then((rows) =>
        tx.gradeItem.updateMany({
          where: {
            sourceKind: "UNIT_MARKS",
            sourceId: { in: rows.map((r) => r.id) },
          },
          data: { title: to.slice(0, 160) },
        }),
      )
      .then(() =>
        tx.unitMarkSheet.updateMany({
          where: { batchId, unit: from },
          data: { unit: to },
        }),
      ),
  ])
}

/**
 * Moves a course's work from its old unit names to the new ones. Units that
 * disappeared are paired with the new names in order; one with work and no
 * new name to go to is refused. Returns the renames made.
 */
export async function carryUnitWork(
  tx: TenantTx,
  courseId: string,
  before: string[],
  after: string[],
): Promise<{ from: string; to: string }[]> {
  const gone = before.filter((u) => !after.includes(u))
  if (!gone.length) return []
  const added = after.filter((u) => !before.includes(u))
  // As many new names as old ones: each line was renamed. Otherwise a unit
  // was also added or removed, and only its place in the list can tell.
  const pairs =
    gone.length === added.length
      ? gone.map((from, i) => ({ from, to: added[i] }))
      : gone.map((from) => {
          const there = after[before.indexOf(from)]
          const sameLength = before.length === after.length
          return {
            from,
            to:
              sameLength && there && added.includes(there) ? there : undefined,
          }
        })
  const done: { from: string; to: string }[] = []
  for (const { from, to } of pairs) {
    if (to) {
      await rename(tx, courseId, from, to)
      done.push({ from, to })
      continue
    }
    const work = await workIn(tx, courseId, from)
    if (work)
      throw new ActionError(
        `The unit “${from}” still has ${work}. Keep it, or change one thing at a time: rename it first, then add or remove other units.`,
        { units: [`“${from}” still has ${work}.`] },
      )
  }
  return done
}
