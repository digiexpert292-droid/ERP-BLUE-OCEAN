import { beforeEach, describe, expect, it } from "vitest"
import type { Rubric } from "@/lib/lms-rules"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  assignmentBatches,
  getAssignment,
  listAssignments,
  listRubrics,
  saveAssignmentFor,
  saveRubricsFor,
  setAssignmentStatusFor,
} from "./assignments"

// The batch in the fixture starts on 2090-09-21.
const DUE = "2090-10-15"

const twoCriteria: Omit<Rubric, "id"> = {
  title: "Report rubric",
  criteria: [
    {
      id: "c1",
      name: "Analysis",
      levels: [
        { label: "Weak", points: 0 },
        { label: "Strong", points: 30 },
      ],
    },
    {
      id: "c2",
      name: "Writing",
      levels: [
        { label: "Weak", points: 0 },
        { label: "Strong", points: 20 },
      ],
    },
  ],
}

describe("assignments and rubrics", () => {
  let world: LmsWorld

  const brief = (patch: Record<string, unknown> = {}) => ({
    batchId: world.batchId,
    unit: UNIT_1,
    title: "Build a REST API",
    instructions: "Hand in one PDF.",
    due: DUE,
    maxMarks: 100,
    rubricId: null,
    allowLate: true,
    latePenaltyPercent: 10,
    status: "Published",
    ...patch,
  })

  async function create(patch: Record<string, unknown> = {}) {
    const r = await saveAssignmentFor(world.admin, brief(patch))
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  async function rubric() {
    const r = await saveRubricsFor(world.admin, { rubrics: [twoCriteria] })
    if (!r.ok) throw new Error(r.error)
    return (await listRubrics(world.admin))[0]
  }

  beforeEach(async () => {
    world = await lmsWorld()
  })

  it("sets an assignment and lists it with a roster of enrolled students", async () => {
    await signInStudent(world, 1)
    await signInStudent(world, 2)
    const id = await create()

    expect(await listAssignments(world.admin)).toMatchObject([
      {
        id,
        batch: "C1",
        unit: UNIT_1,
        due: DUE,
        students: 2,
        submitted: 0,
        status: "Published",
      },
    ])
    const detail = await getAssignment(world.admin, id)
    expect(detail).toMatchObject({
      batchCode: "C1",
      maxMarks: 100,
      allowLate: true,
      latePenaltyPercent: 10,
      canEdit: true,
    })
    expect(detail?.roster.map((s) => [s.name, s.status])).toEqual([
      ["Student 1", "Not submitted"],
      ["Student 2", "Not submitted"],
    ])
  })

  it("refuses a unit off the course, a date before the batch, or a passed date", async () => {
    const offCourse = await saveAssignmentFor(
      world.admin,
      brief({ unit: "Unit 9 Marketing" }),
    )
    expect(offCourse).toMatchObject({
      ok: false,
      fieldErrors: { unit: [expect.any(String)] },
    })

    const early = await saveAssignmentFor(
      world.admin,
      brief({ due: "2090-09-01" }),
    )
    expect(early).toMatchObject({
      ok: false,
      error: "The due date is before the batch starts.",
    })

    // A batch that started long ago, so only "passed" can fail.
    await prisma.batch.update({
      where: { id: world.batchId },
      data: { startDate: new Date("2020-01-01") },
    })
    const passed = await saveAssignmentFor(
      world.admin,
      brief({ due: "2021-01-01" }),
    )
    expect(passed).toMatchObject({
      ok: false,
      error: "The due date has passed.",
    })
  })

  it("lets a trainer set work only on their batch and with the switch on", async () => {
    const trainer = await signInTrainer(world)
    expect(await saveAssignmentFor(trainer, brief())).toMatchObject({
      ok: true,
    })
    expect(
      await saveAssignmentFor(trainer, brief({ batchId: world.otherBatchId })),
    ).toMatchObject({ ok: false })
    expect((await assignmentBatches(trainer)).map((b) => b.code)).toEqual([
      "C1",
    ])

    // Another institute-wide assignment stays out of the trainer's list.
    await create({ batchId: world.otherBatchId, title: "Business plan" })
    expect((await listAssignments(trainer)).map((a) => a.title)).toEqual([
      "Build a REST API",
    ])
  })

  it("refuses a trainer whose Create assignments switch is off", async () => {
    const trainer = await signInTrainer(world, { "assignments.create": false })
    expect(await saveAssignmentFor(trainer, brief())).toMatchObject({
      ok: false,
    })
    const id = await create()
    expect((await getAssignment(trainer, id))?.canEdit).toBe(false)
  })

  it("only attaches a rubric whose top score fits the marks", async () => {
    const r = await rubric()
    const tooSmall = await saveAssignmentFor(
      world.admin,
      brief({ rubricId: r.id, maxMarks: 40 }),
    )
    expect(tooSmall).toMatchObject({
      ok: false,
      fieldErrors: { rubricId: [expect.any(String)] },
    })
    const id = await create({ rubricId: r.id, maxMarks: 50 })
    expect((await getAssignment(world.admin, id))?.rubric?.title).toBe(
      "Report rubric",
    )

    // Growing the rubric past the assignment's marks is refused too.
    const grown = await saveRubricsFor(world.admin, {
      rubrics: [
        {
          ...twoCriteria,
          id: r.id,
          criteria: [
            ...twoCriteria.criteria,
            {
              id: "c3",
              name: "Testing",
              levels: [
                { label: "Weak", points: 0 },
                { label: "Strong", points: 10 },
              ],
            },
          ],
        },
      ],
    })
    expect(grown).toMatchObject({ ok: false })
  })

  it("saves rubrics for full access only and refuses repeated criteria", async () => {
    const trainer = await signInTrainer(world)
    expect(
      await saveRubricsFor(trainer, { rubrics: [twoCriteria] }),
    ).toMatchObject({ ok: false })
    const repeated = await saveRubricsFor(world.admin, {
      rubrics: [
        {
          ...twoCriteria,
          criteria: [twoCriteria.criteria[0], twoCriteria.criteria[0]],
        },
      ],
    })
    expect(repeated).toMatchObject({ ok: false })
    expect(await listRubrics(world.admin)).toEqual([])
  })

  it("publishes, closes and reopens; a closed assignment cannot be edited", async () => {
    const id = await create({ status: "Draft" })
    expect(
      await setAssignmentStatusFor(world.admin, { id, status: "Closed" }),
    ).toMatchObject({ ok: false })
    await setAssignmentStatusFor(world.admin, { id, status: "Published" })
    await setAssignmentStatusFor(world.admin, { id, status: "Closed" })
    expect((await getAssignment(world.admin, id))?.status).toBe("Closed")
    expect(
      await saveAssignmentFor(world.admin, {
        ...brief({ title: "New title" }),
        id,
      }),
    ).toMatchObject({
      ok: false,
      error: "Reopen the assignment before editing it.",
    })

    await setAssignmentStatusFor(world.admin, { id, status: "Published" })
    expect(
      await saveAssignmentFor(world.admin, {
        ...brief({ title: "New title" }),
        id,
      }),
    ).toMatchObject({ ok: true })
    expect((await getAssignment(world.admin, id))?.title).toBe("New title")
  })
})
