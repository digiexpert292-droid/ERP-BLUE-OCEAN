import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { localDriver } from "@/server/storage/local"
import { fileOwners } from "@/server/storage/owners"
import { readFileFor, setStorageDriver } from "@/server/storage/storage"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import { getAssignment, saveAssignmentFor, saveRubricsFor } from "./assignments"
import {
  markSubmissionFor,
  myAssignment,
  myAssignments,
  submitFor,
} from "./submissions"

const pdf = (name = "Report.pdf") =>
  new File([new Uint8Array([37, 80, 68, 70, 1, 2, 3])], name, {
    type: "application/pdf",
  })

describe("submissions and marking", () => {
  let root: string
  let world: LmsWorld
  let ayesha: { id: string; ctx: Context }

  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "boc-submissions-"))
    setStorageDriver(localDriver(root))
  })

  afterAll(async () => {
    setStorageDriver(null)
    await rm(root, { recursive: true, force: true })
  })

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
  })

  async function assignment(patch: Record<string, unknown> = {}) {
    const r = await saveAssignmentFor(world.admin, {
      batchId: world.batchId,
      unit: UNIT_1,
      title: "Build a REST API",
      instructions: "",
      due: "2090-10-15",
      maxMarks: 100,
      rubricId: null,
      allowLate: false,
      latePenaltyPercent: 0,
      status: "Published",
      ...patch,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  /** Moves the due time into the past, so new work is late. */
  const overdue = (id: string) =>
    prisma.assignment.update({
      where: { id },
      data: { dueAt: new Date("2026-01-01T18:59:00Z") },
    })

  const submit = (ctx: Context, assignmentId: string, name?: string) =>
    submitFor(ctx, { assignmentId, file: pdf(name) })

  async function submissionId(assignmentId: string) {
    return (
      await prisma.submission.findFirstOrThrow({
        where: { assignmentId, studentId: ayesha.id },
      })
    ).id
  }

  it("hands in, replaces before marking, and shows on both sides", async () => {
    const id = await assignment()
    expect(await submit(ayesha.ctx, id, "First.pdf")).toMatchObject({
      ok: true,
      data: { late: false },
    })
    expect(await submit(ayesha.ctx, id, "Second.pdf")).toMatchObject({
      ok: true,
    })
    expect(await prisma.submission.count()).toBe(1)

    const mine = await myAssignment(ayesha.ctx, id)
    expect(mine).toMatchObject({
      submission: "Submitted",
      file: { name: "Second.pdf" },
    })
    expect(await myAssignments(ayesha.ctx)).toMatchObject([
      { id, submission: "Submitted" },
    ])
    const roster = (await getAssignment(world.admin, id))!.roster
    expect(roster).toMatchObject([{ name: "Student 1", status: "Submitted" }])
  })

  it("hides drafts and other batches from the student", async () => {
    const draft = await assignment({ status: "Draft" })
    const other = await assignment({
      batchId: world.otherBatchId,
      title: "Business plan",
    })
    expect(await myAssignments(ayesha.ctx)).toEqual([])
    expect(await myAssignment(ayesha.ctx, draft)).toBeNull()
    expect(await submit(ayesha.ctx, other)).toMatchObject({ ok: false })
  })

  it("refuses work after the due date unless late work is accepted", async () => {
    const strict = await assignment()
    await overdue(strict)
    expect(await submit(ayesha.ctx, strict)).toMatchObject({
      ok: false,
      error: "The due date has passed; late work is not accepted.",
    })
    expect(await prisma.submission.count()).toBe(0)

    const lenient = await assignment({
      allowLate: true,
      latePenaltyPercent: 10,
    })
    await overdue(lenient)
    expect(await submit(ayesha.ctx, lenient)).toMatchObject({
      ok: true,
      data: { late: true },
    })
    expect((await myAssignment(ayesha.ctx, lenient))?.submission).toBe("Late")
  })

  it("takes the late penalty off: 50/100 with 10% off is stored as 45", async () => {
    const id = await assignment({ allowLate: true, latePenaltyPercent: 10 })
    await overdue(id)
    await submit(ayesha.ctx, id)
    const trainer = await signInTrainer(world)
    const marked = await markSubmissionFor(trainer, {
      submissionId: await submissionId(id),
      marks: 50,
      feedback: "Good structure.",
    })
    expect(marked).toMatchObject({ ok: true, data: { marks: 45, penalty: 10 } })

    const s = await prisma.submission.findFirstOrThrow({})
    expect(s.marks).toBe(45)
    expect(s.markedById).toBe(trainer.viewer!.membershipId)
    expect(s.markedAt).toBeInstanceOf(Date)
    expect(await myAssignment(ayesha.ctx, id)).toMatchObject({
      submission: "Marked",
      marks: 45,
      feedback: "Good structure.",
    })
    // Marked work can no longer be replaced.
    await prisma.assignment.update({
      where: { id },
      data: { dueAt: new Date("2099-01-01") },
    })
    expect(await submit(ayesha.ctx, id)).toMatchObject({ ok: false })
  })

  it("marks with a rubric, scaled to the assignment's marks", async () => {
    await saveRubricsFor(world.admin, {
      rubrics: [
        {
          title: "Report rubric",
          criteria: [
            {
              id: "c1",
              name: "Analysis",
              levels: [
                { label: "Weak", points: 0 },
                { label: "Good", points: 5 },
                { label: "Strong", points: 10 },
              ],
            },
          ],
        },
      ],
    })
    const rubric = await prisma.rubric.findFirstOrThrow({})
    const id = await assignment({ rubricId: rubric.id, maxMarks: 20 })
    await submit(ayesha.ctx, id)
    const submission = await submissionId(id)

    expect(
      await markSubmissionFor(world.admin, {
        submissionId: submission,
        rubricPicks: {},
      }),
    ).toMatchObject({ ok: false, error: "Pick one level for every criterion." })
    expect(
      await markSubmissionFor(world.admin, {
        submissionId: submission,
        rubricPicks: { c1: 1 },
      }),
    ).toMatchObject({ ok: true, data: { marks: 10 } })
  })

  it("refuses marks over the maximum and a trainer with marking off", async () => {
    const id = await assignment()
    await submit(ayesha.ctx, id)
    const submission = await submissionId(id)
    expect(
      await markSubmissionFor(world.admin, {
        submissionId: submission,
        marks: 101,
      }),
    ).toMatchObject({ ok: false, fieldErrors: { marks: [expect.any(String)] } })

    const switchedOff = await signInTrainer(world, { "marks.edit": false })
    expect(
      await markSubmissionFor(switchedOff, {
        submissionId: submission,
        marks: 60,
      }),
    ).toMatchObject({ ok: false })
    expect((await getAssignment(switchedOff, id))?.canMark).toBe(false)
  })

  it("serves the file to its student and the batch's staff, not to another student", async () => {
    const id = await assignment()
    await submit(ayesha.ctx, id)
    const { fileKey } = await prisma.submission.findFirstOrThrow({})
    const bilal = await signInStudent(world, 2)
    const trainer = await signInTrainer(world)

    expect(await readFileFor(ayesha.ctx, fileKey, fileOwners)).not.toBeNull()
    expect(await readFileFor(world.admin, fileKey, fileOwners)).not.toBeNull()
    expect(await readFileFor(trainer, fileKey, fileOwners)).not.toBeNull()
    // The file route answers 404 whenever readFileFor gives null.
    expect(await readFileFor(bilal.ctx, fileKey, fileOwners)).toBeNull()
  })
})
