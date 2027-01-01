import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { sessionDates } from "@/lib/schedule-rules"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
  updateBatchFor,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { createRoomFor } from "@/server/modules/academics/rooms"
import { createStudentFor } from "@/server/modules/students/students"
import {
  assignTrainerFor,
  createTrainerFor,
} from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { makeAccount, makeMember } from "@/test/factories"
import { addLead } from "@/test/lead-trainer"
import { createSlotFor, deleteSlotFor, listSlots } from "./slots"

const START = "2090-09-21"
const END = "2091-09-20"

describe("timetable slots", () => {
  let admin: Context
  let courseId: string
  let lab: string
  let zoom: string
  let c1: string
  let c2: string

  async function addBatch(code: string, roomId = "") {
    const b = await createBatchFor(admin, {
      code,
      courseId,
      intakeId: (await prisma.intake.findFirstOrThrow()).id,
      roomId,
      mode: "Full-time",
      capacity: 25,
      start: START,
      end: END,
    })
    if (!b.ok) throw new Error(b.error)
    return b.data.id
  }

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      durationMonths: 12,
      progression: "",
    })
    if (!p.ok) throw new Error(p.error)
    const c = await createCourseFor(admin, {
      code: "HNC-COM",
      name: "HNC Computing",
      programmeId: p.data.id,
      pathway: "Computing",
      credits: 120,
      units: "",
      status: "Active",
    })
    if (!c.ok) throw new Error(c.error)
    courseId = c.data.id
    await createIntakeFor(admin, {
      name: "Fall 2090",
      start: START,
      end: END,
      isOpen: true,
    })
    const r1 = await createRoomFor(admin, {
      name: "Lab 2",
      type: "Physical",
      capacity: 25,
      location: "Ground",
    })
    const r2 = await createRoomFor(admin, {
      name: "Zoom 1",
      type: "Online",
      capacity: 100,
      location: "Zoom",
    })
    if (!r1.ok || !r2.ok) throw new Error("rooms")
    lab = r1.data.id
    zoom = r2.data.id
    c1 = await addBatch("C1", lab)
    c2 = await addBatch("C2")
    await addLead(admin, 1, c1)
    await addLead(admin, 2, c2)
  })

  const slot = (extra: Record<string, string> = {}) => ({
    batchId: c1,
    day: "Mon",
    start: "09:00",
    end: "11:00",
    roomId: "",
    ...extra,
  })

  it("creates one class per Monday to the batch end, at 09:00 PKT (04:00 UTC)", async () => {
    const res = await createSlotFor(admin, slot())
    const mondays = sessionDates({
      from: START,
      until: END,
      day: "Mon",
      holidays: new Set(),
    })
    expect(res).toMatchObject({ ok: true, data: { sessions: mondays.length } })

    const first = await prisma.classSession.findFirstOrThrow({
      orderBy: { startsAt: "asc" },
    })
    expect(first.startsAt.toISOString()).toBe(`${mondays[0]}T04:00:00.000Z`)
    expect(first.roomId).toBe(lab)
    expect(await listSlots(admin)).toEqual([
      expect.objectContaining({
        batch: "C1",
        day: "Mon",
        room: "Lab 2",
        roomOnline: false,
        details: {
          mode: "Full-time",
          intake: expect.any(String),
          from: START,
          to: END,
          location: "Ground",
          students: 0,
          capacity: 25,
          upcoming: mondays.length,
          next: { date: mondays[0], start: "09:00", end: "11:00" },
        },
      }),
    ])
    expect(
      await prisma.auditLog.findFirst({
        where: { recordType: "timetable_slot" },
      }),
    ).toMatchObject({
      summary: `Class slot added: C1 · Mon 09:00–11:00 (${mondays.length} classes)`,
    })
  })

  it("refuses a batch, room or trainer clash and a class ending before it starts", async () => {
    await createSlotFor(admin, slot())
    expect(
      await createSlotFor(admin, slot({ start: "10:00", end: "12:00" })),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        start: [
          "Time not available: this batch already has a class (C1 · Mon 09:00–11:00)",
        ],
      },
    })
    expect(
      await createSlotFor(admin, slot({ batchId: c2, roomId: lab })),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        start: ["Room not available: Lab 2 is in use (C1 · Mon 09:00–11:00)"],
      },
    })
    expect(
      await createSlotFor(admin, slot({ batchId: c2, roomId: zoom })),
    ).toMatchObject({ ok: true })
    expect(
      await createSlotFor(admin, slot({ start: "18:00", end: "09:00" })),
    ).toMatchObject({
      ok: false,
      fieldErrors: { end: ["End time must be after the start time."] },
    })
  })

  it("refuses a trainer or room given to a batch later when it would clash", async () => {
    await createSlotFor(admin, slot())
    await createSlotFor(admin, slot({ batchId: c2 }))
    const lead = await prisma.batchTrainer.findFirstOrThrow({
      where: { batchId: c1 },
      include: { trainer: { select: { name: true } } },
    })
    expect(
      await assignTrainerFor(admin, { batchId: c2, trainerId: lead.trainerId }),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        trainerId: [
          `C2: Trainer not available: ${lead.trainer.name} is teaching (C1 · Mon 09:00–11:00)`,
        ],
      },
    })
    expect(await prisma.batchTrainer.count({ where: { batchId: c2 } })).toBe(1)

    const b2 = await prisma.batch.findFirstOrThrow({ where: { id: c2 } })
    const update = (roomId: string) =>
      updateBatchFor(admin, {
        id: c2,
        code: "C2",
        courseId,
        intakeId: b2.intakeId,
        roomId,
        mode: "Full-time",
        capacity: b2.capacity,
        start: START,
        end: END,
      })
    expect(await update(lab)).toMatchObject({
      ok: false,
      fieldErrors: {
        roomId: ["Room not available: Lab 2 is in use (C1 · Mon 09:00–11:00)"],
      },
    })
    expect(await update(zoom)).toMatchObject({ ok: true })
    expect(await listSlots(admin)).toHaveLength(2)
  })

  it("skips holidays and removes only upcoming classes with the slot", async () => {
    const mondays = sessionDates({
      from: START,
      until: END,
      day: "Mon",
      holidays: new Set(),
    })
    await prisma.holiday.create({
      data: {
        tenantId: admin.tenantId,
        date: new Date(mondays[1]!),
        name: "Eid",
      },
    })
    const res = await createSlotFor(admin, slot())
    if (!res.ok) throw new Error(res.error)
    expect(res.data.sessions).toBe(mondays.length - 1)

    // One class already held stays when the slot goes.
    await prisma.classSession.updateMany({
      where: { startsAt: new Date(`${mondays[0]}T04:00:00.000Z`) },
      data: { status: "COMPLETED" },
    })
    expect(await deleteSlotFor(admin, { slotId: res.data.id })).toMatchObject({
      ok: true,
      data: { removed: mondays.length - 2 },
    })
    expect(await prisma.classSession.count()).toBe(1)
    expect(await listSlots(admin)).toEqual([])
  })

  it("shows a trainer and a student only their own batches' slots", async () => {
    await createSlotFor(admin, slot())
    await createSlotFor(admin, slot({ batchId: c2, day: "Tue" }))

    const t = await createTrainerFor(admin, {
      name: "Usman Tariq",
      email: "usman@example.com",
      phone: "+92 301 7654321",
      type: "Visiting",
      qualification: "MS CS",
      subjects: "Programming",
      ratePerHour: "2500",
      monthlySalary: "",
      city: "Lahore",
      switches: {},
      batchIds: [c2],
    })
    if (!t.ok) throw new Error(t.error)
    const trainerAccount = await makeAccount("usman@example.com")
    await prisma.user.updateMany({
      where: { email: "usman@example.com" },
      data: { authUserId: trainerAccount.id, status: "ACTIVE" },
    })
    const trainer = await buildContext({ authUserId: trainerAccount.id })
    expect((await listSlots(trainer)).map((s) => s.batch)).toEqual(["C2"])

    const s = await createStudentFor(admin, {
      name: "Ayesha Khan",
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: "34101-1234567-2",
      phone: "+92 300 1234567",
      email: "ayesha@example.com",
      address: "House 12",
      city: "Gujranwala",
      country: "Pakistan",
      guardianName: "",
      guardianRelation: "",
      guardianPhone: "",
      guardianEmail: "",
      parentPortal: false,
      courseId,
      batchId: c1,
      notes: "",
    })
    if (!s.ok) throw new Error(s.error)
    const studentAccount = await makeAccount("ayesha@example.com")
    const role = await prisma.role.findFirstOrThrow({
      where: { key: "student" },
    })
    const user = await prisma.user.create({
      data: {
        tenantId: admin.tenantId,
        authUserId: studentAccount.id,
        name: "Ayesha Khan",
        email: "ayesha@example.com",
        status: "ACTIVE",
        roleId: role.id,
      },
    })
    await prisma.student.update({
      where: { id: s.data.id },
      data: { userId: user.id },
    })
    const student = await buildContext({ authUserId: studentAccount.id })
    const seen = await listSlots(student)
    expect(seen.map((x) => x.batch)).toEqual(["C1"])
    expect(seen[0]!.details.students).toBeNull()
    // A student cannot add classes.
    expect(await createSlotFor(student, slot({ day: "Wed" }))).toMatchObject({
      ok: false,
    })
  })

  it("refuses a batch without a trainer", async () => {
    const c3 = await addBatch("C3")
    expect(
      await createSlotFor(admin, slot({ batchId: c3, day: "Wed" })),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        batchId: [
          "This batch has no trainer. Assign a trainer to the batch first.",
        ],
      },
    })
    expect(await prisma.classSession.count()).toBe(0)
  })

  it("refuses a trainer adding a slot", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await createSlotFor(trainer, slot())).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
