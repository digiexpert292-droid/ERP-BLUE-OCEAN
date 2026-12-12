import { beforeEach, describe, expect, it } from "vitest"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import type { Context } from "@/server/context/context"
import {
  approveMarksFor,
  markSheet,
  markSheets,
  marksApprovals,
  returnMarksFor,
  saveMarksFor,
  sendMarksFor,
} from "./marks"

describe("unit marks", () => {
  let world: LmsWorld
  let trainer: Context
  let s1: string
  let s2: string

  const sheet = (scores: [number | null, number | null], unit = UNIT_1) => ({
    batchId: world.batchId,
    unit,
    rows: [
      { studentId: s1, score: scores[0], feedback: "Good structure" },
      { studentId: s2, score: scores[1], feedback: "" },
    ],
  })

  beforeEach(async () => {
    world = await lmsWorld()
    s1 = (await signInStudent(world, 1)).id
    s2 = (await signInStudent(world, 2)).id
    trainer = await signInTrainer(world)
  })

  it("lists a sheet per unit of the trainer's batches, with grades", async () => {
    expect(await saveMarksFor(trainer, sheet([82, null]))).toMatchObject({
      ok: true,
    })
    const sheets = await markSheets(trainer)
    expect(sheets.map((s) => s.unit)).toEqual([UNIT_1, UNIT_2])
    expect(sheets[0]).toMatchObject({ status: "Draft", canEdit: true })
    expect(sheets[0]!.rows).toMatchObject([
      { name: "Student 1", score: 82, grade: "Distinction" },
      { name: "Student 2", score: null },
    ])
    expect(sheets[1]!.id).toBeUndefined()
  })

  it("refuses a score above 100", async () => {
    expect(await saveMarksFor(trainer, sheet([101, 50]))).toMatchObject({
      ok: false,
    })
  })

  it("needs every student marked before sending", async () => {
    expect(await sendMarksFor(trainer, sheet([70, null]))).toEqual({
      ok: false,
      error: "1 student(s) still need a mark before sending.",
    })
  })

  it("locks a sent sheet for the trainer until it is approved or returned", async () => {
    const sent = await sendMarksFor(trainer, sheet([70, 45]))
    expect(sent).toMatchObject({
      ok: true,
      data: { status: "Sent for approval" },
    })
    expect(await saveMarksFor(trainer, sheet([75, 45]))).toEqual({
      ok: false,
      error: "These marks are waiting for approval and cannot change.",
    })
    expect(await marksApprovals(trainer)).toEqual([])
    const [waiting] = await marksApprovals(world.admin)
    expect(waiting).toMatchObject({ unit: UNIT_1, by: "Usman Tariq" })
    expect(waiting!.rows.map((r) => r.grade)).toEqual(["Merit", "Refer"])

    expect(
      await approveMarksFor(trainer, { sheetId: waiting!.id }),
    ).toMatchObject({ ok: false })
    expect(
      await approveMarksFor(world.admin, { sheetId: waiting!.id }),
    ).toMatchObject({ ok: true })
    expect(
      (await markSheet(trainer, { batchId: world.batchId, unit: UNIT_1 }))
        ?.status,
    ).toBe("Approved")
    expect(await saveMarksFor(trainer, sheet([75, 45]))).toMatchObject({
      ok: false,
      error: "These marks are approved; ask the coordinator to reopen them.",
    })
  })

  it("lets a returned sheet be edited again, keeping the note", async () => {
    const sent = await sendMarksFor(trainer, sheet([70, 45]))
    const id = sent.ok ? sent.data.id : ""
    expect(
      await returnMarksFor(world.admin, {
        sheetId: id,
        note: "Add feedback for the Refer grade.",
      }),
    ).toMatchObject({ ok: true })

    expect(await saveMarksFor(trainer, sheet([70, 52]))).toMatchObject({
      ok: true,
    })
    const after = await markSheet(trainer, {
      batchId: world.batchId,
      unit: UNIT_1,
    })
    expect(after).toMatchObject({
      status: "Returned",
      note: "Add feedback for the Refer grade.",
      canEdit: true,
    })
    expect(after!.rows[1]).toMatchObject({ score: 52, grade: "Pass" })

    expect(await sendMarksFor(trainer, sheet([70, 52]))).toMatchObject({
      ok: true,
    })
    expect(
      await markSheet(trainer, { batchId: world.batchId, unit: UNIT_1 }),
    ).toMatchObject({ status: "Sent for approval", note: undefined })
  })

  it("keeps trainers to their own batches and the course's units", async () => {
    expect(
      await saveMarksFor(trainer, {
        ...sheet([70, 45]),
        batchId: world.otherBatchId,
      }),
    ).toMatchObject({ ok: false })
    expect(
      await markSheet(trainer, { batchId: world.otherBatchId, unit: UNIT_1 }),
    ).toBeNull()
    expect(
      await saveMarksFor(trainer, { ...sheet([70, 45]), unit: "Unit 9 Art" }),
    ).toEqual({ ok: false, error: "This unit is not on the batch's course." })
  })

  it("approves marks an admin sends", async () => {
    expect(await sendMarksFor(world.admin, sheet([90, 66]))).toMatchObject({
      ok: true,
      data: { status: "Approved" },
    })
  })
})
