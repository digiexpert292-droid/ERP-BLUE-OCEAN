import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { sessionDates } from "@/lib/schedule-rules"
import { addDays } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { createRoomFor } from "@/server/modules/academics/rooms"
import { createStudentFor } from "@/server/modules/students/students"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"
import { addLead } from "@/test/lead-trainer"
import {
  cancelSessionFor,
  getSession,
  listSessions,
  rescheduleSessionFor,
  saveSessionNotesFor,
} from "./sessions"
import { createSlotFor } from "./slots"

const START = "2090-09-21"
const END = "2091-09-20"
const mon = sessionDates({
  from: START,
  until: END,
  day: "Mon",
  holidays: new Set(),
})[0]!
const tue = addDays(mon, 1)

describe("class sessions", () => {
  let admin: Context
  let courseId: string
  let c1: string
  let c2: string

  async function batch(code: string, roomId: string) {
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

  /** A trainer on `batchIds` who has signed in, with optional switch values. */
  async function trainer(
    email: string,
    phone: string,
    batchIds: string[],
    switches = {},
  ) {
    const t = await createTrainerFor(admin, {
      name: email,
      email,
      phone,
      type: "Visiting",
      qualification: "MS CS",
      subjects: "Programming",
      ratePerHour: "2500",
      monthlySalary: "",
      city: "Lahore",
      switches,
      batchIds,
    })
    if (!t.ok) throw new Error(t.error)
    const account = await makeAccount(email)
    await prisma.user.updateMany({
      where: { email },
      data: { authUserId: account.id, status: "ACTIVE" },
    })
    return buildContext({ authUserId: account.id })
  }

  const sessionOn = async (batchId: string, date: string) =>
    (await listSessions(admin, { from: date, to: date })).find(
      (s) => s.batchId === batchId,
    )!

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
    const lab = await createRoomFor(admin, {
      name: "Lab 2",
      type: "Physical",
      capacity: 25,
      location: "G",
    })
    if (!lab.ok) throw new Error(lab.error)
    c1 = await batch("C1", lab.data.id)
    c2 = await batch("C2", lab.data.id)
    await addLead(admin, 1, c1)
    await addLead(admin, 2, c2)
    await createSlotFor(admin, {
      batchId: c1,
      day: "Mon",
      start: "09:00",
      end: "11:00",
      roomId: "",
    })
    await createSlotFor(admin, {
      batchId: c2,
      day: "Tue",
      start: "14:00",
      end: "16:00",
      roomId: "",
    })
  })

  it("lists a week's classes in time order, in campus time", async () => {
    const week = await listSessions(admin, { from: mon, to: addDays(mon, 6) })
    expect(
      week.map((s) => [s.batch, s.date, s.start, s.end, s.status]),
    ).toEqual([
      ["C1", mon, "09:00", "11:00", "Scheduled"],
      ["C2", tue, "14:00", "16:00", "Scheduled"],
    ])
    expect(week[0]).toMatchObject({
      room: "Lab 2",
      topic: "C1 class",
      marked: 0,
    })
  })

  it("cancels with a reason and moves a class, refusing a clash", async () => {
    const monday = await sessionOn(c1, mon)
    expect(
      await rescheduleSessionFor(admin, {
        sessionId: monday.id,
        date: tue,
        start: "15:00",
        end: "17:00",
        reason: "Room needed",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        start: [
          `Room not available: Lab 2 is in use (C2 · ${tue} 14:00–16:00)`,
        ],
      },
    })
    expect(
      await rescheduleSessionFor(admin, {
        sessionId: monday.id,
        date: tue,
        start: "09:00",
        end: "11:00",
        reason: "Room needed",
      }),
    ).toMatchObject({ ok: true })
    const moved = await sessionOn(c1, tue)
    expect(moved).toMatchObject({
      start: "09:00",
      rescheduledFrom: `${mon} 09:00`,
    })

    expect(
      await cancelSessionFor(admin, {
        sessionId: moved.id,
        reason: "Trainer unwell",
      }),
    ).toMatchObject({ ok: true })
    expect(await sessionOn(c1, tue)).toMatchObject({
      status: "Cancelled",
      cancelReason: "Trainer unwell",
    })
  })

  it("lets a trainer cancel only their own class, and only with the switch on", async () => {
    const own = await trainer("usman@example.com", "+92 301 1111111", [c1], {
      "classes.schedule": true,
    })
    const off = await trainer("sara@example.com", "+92 301 2222222", [c2], {
      "classes.schedule": false,
    })
    const monday = await sessionOn(c1, mon)
    const tuesday = await sessionOn(c2, tue)

    expect(
      await cancelSessionFor(own, {
        sessionId: tuesday.id,
        reason: "Not mine at all",
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(
      await cancelSessionFor(off, {
        sessionId: tuesday.id,
        reason: "Switch is off",
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(
      await cancelSessionFor(own, {
        sessionId: monday.id,
        reason: "Trainer unwell",
      }),
    ).toMatchObject({ ok: true })

    // A trainer does not even see another trainer's class.
    expect(await getSession(own, tuesday.id)).toBeNull()
    expect(
      (await listSessions(own, { from: mon, to: tue })).map((s) => s.batch),
    ).toEqual(["C1"])
  })

  it("puts only students enrolled by the class day on its roster", async () => {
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
    const monday = await sessionOn(c1, mon)
    expect((await getSession(admin, monday.id))?.roster).toEqual([
      expect.objectContaining({
        name: "Ayesha Khan",
        studentNo: "BO-0001",
        mark: null,
      }),
    ])
    // Enrolled after the class: not on that class's roster.
    await prisma.enrolment.updateMany({
      data: { enrolledOn: new Date(`${addDays(mon, 3)}T05:00:00Z`) },
    })
    expect((await getSession(admin, monday.id))?.roster).toEqual([])
  })

  it("saves the topic, recording link and notes", async () => {
    const monday = await sessionOn(c1, mon)
    expect(
      await saveSessionNotesFor(admin, {
        sessionId: monday.id,
        topic: "Loops",
        recordingUrl: "https://drive.example.com/r1",
        notes: "Homework: ex 3",
      }),
    ).toMatchObject({ ok: true })
    expect(await getSession(admin, monday.id)).toMatchObject({
      topic: "Loops",
      recordingUrl: "https://drive.example.com/r1",
      notes: "Homework: ex 3",
    })
    expect(
      await saveSessionNotesFor(admin, {
        sessionId: monday.id,
        topic: "",
        recordingUrl: "not a link",
        notes: "",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { recordingUrl: [expect.any(String)] },
    })
  })
})
