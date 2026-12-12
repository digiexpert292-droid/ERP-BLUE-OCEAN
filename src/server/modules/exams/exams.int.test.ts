import { beforeEach, describe, expect, it } from "vitest"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createRoomFor } from "@/server/modules/academics/rooms"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import { cancelExamFor, listExams, saveExamFor } from "./exams"

describe("exam schedule", () => {
  let world: LmsWorld
  let roomA: string
  let roomB: string
  let me: string

  beforeEach(async () => {
    world = await lmsWorld()
    const room = async (name: string) => {
      const r = await createRoomFor(world.admin, {
        name,
        type: "Physical",
        capacity: 30,
        location: "Main campus",
      })
      if (!r.ok) throw new Error(r.error)
      return r.data.id
    }
    roomA = await room("Hall A")
    roomB = await room("Hall B")
    me = world.admin.viewer!.membershipId
  })

  const exam = (p: Record<string, unknown> = {}, ctx: Context = world.admin) =>
    saveExamFor(ctx, {
      batchId: world.batchId,
      unit: UNIT_1,
      type: "Written",
      date: "2090-12-10",
      start: "10:00",
      end: "12:00",
      roomId: roomA,
      invigilatorIds: [me],
      ...p,
    })

  it("schedules an exam with its unit number", async () => {
    expect(await exam()).toMatchObject({ ok: true, data: { created: true } })
    expect(await listExams(world.admin)).toMatchObject([
      {
        unit: UNIT_1,
        unitNo: 1,
        room: "Hall A",
        status: "Scheduled",
        maxMarks: 100,
        weight: 40,
      },
    ])
  })

  it("refuses room, batch and invigilator clashes", async () => {
    await exam()
    const other = { batchId: world.otherBatchId, unit: UNIT_1 }
    expect(await exam({ ...other, invigilatorIds: [] })).toMatchObject({
      ok: false,
    })
    const trainer = await signInTrainer(world)
    const usman = trainer.viewer!.membershipId
    expect(
      await exam({ ...other, start: "11:00", invigilatorIds: [usman] }),
    ).toMatchObject({ ok: false, error: expect.stringContaining("room") })
    expect(
      await exam({ unit: UNIT_2, roomId: roomB, invigilatorIds: [usman] }),
    ).toMatchObject({ ok: false, error: expect.stringContaining("C1") })
    expect(
      await exam({ ...other, roomId: roomB, invigilatorIds: [me] }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("invigilates"),
    })
    expect(
      await exam({ ...other, roomId: roomB, invigilatorIds: [usman] }),
    ).toMatchObject({ ok: true })
  })

  it("allows one exam per unit until it is cancelled", async () => {
    const first = await exam()
    if (!first.ok) throw new Error(first.error)
    expect(await exam({ date: "2090-12-20" })).toMatchObject({
      ok: false,
      error: expect.stringContaining("already has an exam"),
    })
    expect(
      await cancelExamFor(world.admin, {
        id: first.data.id,
        reason: "Clashes with Eid",
      }),
    ).toMatchObject({ ok: true })
    expect(await exam({ date: "2090-12-20" })).toMatchObject({ ok: true })
  })

  it("refuses another course's unit and dates outside the batch", async () => {
    expect(await exam({ unit: "Unit 9 Marketing" })).toMatchObject({
      ok: false,
    })
    expect(await exam({ date: "2092-01-10" })).toMatchObject({ ok: false })
  })

  it("keeps the maximum marks once marks are in", async () => {
    const r = await exam()
    if (!r.ok) throw new Error(r.error)
    const ayesha = await signInStudent(world, 1)
    await prisma.examMark.create({
      data: {
        tenantId: world.admin.tenantId,
        examId: r.data.id,
        studentId: ayesha.id,
        marks: 60,
      },
    })
    expect(await exam({ id: r.data.id, maxMarks: 50 })).toMatchObject({
      ok: false,
    })
    expect(
      await exam({ id: r.data.id, start: "14:00", end: "16:00" }),
    ).toMatchObject({ ok: true })
  })

  it("shows a trainer only their batches and the exams they invigilate", async () => {
    const trainer = await signInTrainer(world)
    await exam({ batchId: world.otherBatchId })
    expect(await listExams(trainer)).toEqual([])
    await exam({
      batchId: world.otherBatchId,
      unit: UNIT_2,
      date: "2090-12-11",
      invigilatorIds: [trainer.viewer!.membershipId],
    })
    await exam({ date: "2090-12-12" })
    expect((await listExams(trainer)).map((e) => e.unit)).toEqual([
      UNIT_2,
      UNIT_1,
    ])
    expect(await exam({ date: "2090-12-13" }, trainer)).toMatchObject({
      ok: false,
    })
  })
})
