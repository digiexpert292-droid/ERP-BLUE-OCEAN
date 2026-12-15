import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  createBatchFor,
  createIntakeFor,
  deleteBatchFor,
  deleteIntakeFor,
  getBatch,
  listBatches,
  listIntakes,
  updateBatchFor,
  updateIntakeFor,
} from "./batches"
import { createCourseFor, createProgrammeFor } from "./courses"
import { createRoomFor } from "./rooms"

// Far from today, so the status does not depend on when the tests run.
const intake = {
  name: "Fall 2090",
  start: "2090-09-21",
  end: "2091-09-20",
  isOpen: true,
}

describe("intakes and batches", () => {
  let admin: Context
  let courseId: string
  let roomId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })

    const programme = await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      durationMonths: 12,
      progression: "",
    })
    if (!programme.ok) throw new Error(programme.error)
    const course = await createCourseFor(admin, {
      code: "HNC-COM",
      name: "HNC Computing",
      programmeId: programme.data.id,
      pathway: "Computing",
      credits: 120,
      units: "",
      status: "Active",
    })
    if (!course.ok) throw new Error(course.error)
    courseId = course.data.id
    const room = await createRoomFor(admin, {
      name: "Lab 2",
      type: "Physical",
      capacity: 25,
      location: "Ground floor",
    })
    if (!room.ok) throw new Error(room.error)
    roomId = room.data.id
  })

  const batch = (intakeId: string) => ({
    code: "HNC Computing C1",
    courseId,
    intakeId,
    roomId,
    mode: "Full-time",
    capacity: "25",
    start: "2090-09-21",
    end: "2091-09-20",
  })

  async function addIntake() {
    const res = await createIntakeFor(admin, intake)
    if (!res.ok) throw new Error(res.error)
    return res.data.id
  }

  it("adds an intake and a batch, with audit rows and statuses from the dates", async () => {
    const intakeId = await addIntake()
    const res = await createBatchFor(admin, batch(intakeId))
    expect(res.ok).toBe(true)
    if (!res.ok) return

    expect(await listIntakes(admin)).toEqual([
      expect.objectContaining({
        name: "Fall 2090",
        start: "21 Sep 2090",
        status: "Open for admission",
        batches: 1,
        students: 0,
      }),
    ])
    expect(await listBatches(admin)).toEqual([
      expect.objectContaining({
        code: "HNC Computing C1",
        course: "HNC Computing",
        intake: "Fall 2090",
        mode: "Full-time",
        trainers: "",
        room: "Lab 2",
        students: 0,
        status: "Upcoming",
      }),
    ])
    expect(await getBatch(admin, res.data.id)).toMatchObject({
      course: { id: courseId, name: "HNC Computing" },
      room: { name: "Lab 2", type: "Physical" },
      capacity: 25,
      trainers: [],
      roster: [],
      slots: [],
    })
    const summaries = (await prisma.auditLog.findMany()).map((a) => a.summary)
    expect(summaries).toEqual(
      expect.arrayContaining([
        "Intake added: Fall 2090",
        "Batch added: HNC Computing C1",
      ]),
    )
  })

  it("allows a batch without a room", async () => {
    const res = await createBatchFor(admin, {
      ...batch(await addIntake()),
      roomId: "",
    })
    expect(res.ok).toBe(true)
    expect(await listBatches(admin)).toEqual([
      expect.objectContaining({ room: "—" }),
    ])
  })

  it("refuses repeated names, dates out of order and unknown links", async () => {
    const intakeId = await addIntake()
    expect(
      await createIntakeFor(admin, { ...intake, name: "fall 2090" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { name: ["This intake already exists."] },
    })
    expect(
      await createIntakeFor(admin, {
        ...intake,
        name: "Spring 2091",
        end: "2090-01-01",
      }),
    ).toMatchObject({ ok: false, fieldErrors: { end: [expect.any(String)] } })

    await createBatchFor(admin, batch(intakeId))
    expect(await createBatchFor(admin, batch(intakeId))).toMatchObject({
      ok: false,
      fieldErrors: { code: ["This batch code is already used."] },
    })
    expect(
      await createBatchFor(admin, {
        ...batch(intakeId),
        code: "C2",
        intakeId: "missing",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { intakeId: ["Choose an intake."] },
    })
    expect(await prisma.batch.count()).toBe(1)
  })

  it("refuses a trainer and returns null for an unknown batch", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await createIntakeFor(trainer, intake)).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(await getBatch(admin, "missing")).toBeNull()
  })

  it("edits an intake and a batch, keeping names and codes unique", async () => {
    const intakeId = await addIntake()
    const b = await createBatchFor(admin, batch(intakeId))
    if (!b.ok) throw new Error(b.error)
    const other = await createBatchFor(admin, {
      ...batch(intakeId),
      code: "C2",
    })
    if (!other.ok) throw new Error(other.error)

    expect(
      await updateIntakeFor(admin, { ...intake, id: intakeId, isOpen: false }),
    ).toMatchObject({ ok: true })
    expect((await listIntakes(admin))[0]).toMatchObject({
      status: "Closed",
      form: { start: "2090-09-21", end: "2091-09-20", isOpen: false },
    })

    expect(
      await updateBatchFor(admin, {
        ...batch(intakeId),
        id: b.data.id,
        code: "c2",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { code: ["This batch code is already used."] },
    })
    expect(
      await updateBatchFor(admin, {
        ...batch(intakeId),
        id: b.data.id,
        roomId: "",
        capacity: "30",
        end: "2090-09-01",
      }),
    ).toMatchObject({ ok: false, fieldErrors: { end: expect.any(Array) } })
    expect(
      await updateBatchFor(admin, {
        ...batch(intakeId),
        id: b.data.id,
        roomId: "",
        capacity: "30",
      }),
    ).toMatchObject({ ok: true })
    expect(await getBatch(admin, b.data.id)).toMatchObject({
      capacity: 30,
      room: null,
      form: { roomId: "", start: "2090-09-21" },
    })
  })

  it("deletes an empty batch, then its intake; an intake with batches stays", async () => {
    const intakeId = await addIntake()
    const b = await createBatchFor(admin, batch(intakeId))
    if (!b.ok) throw new Error(b.error)
    expect(await deleteIntakeFor(admin, { id: intakeId })).toMatchObject({
      ok: false,
      error:
        "This intake has batches. Close admissions for it instead of deleting it.",
    })
    expect(await deleteBatchFor(admin, { id: b.data.id })).toMatchObject({
      ok: true,
    })
    expect(await deleteIntakeFor(admin, { id: intakeId })).toMatchObject({
      ok: true,
    })
    expect(await prisma.batch.count()).toBe(0)
    expect(await prisma.intake.count()).toBe(0)
  })
})
