import { hashPassword } from "better-auth/crypto"
import { beforeAll, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { addDays, campusToday } from "@/lib/time"
import { weekdayFor } from "@/lib/schedule-rules"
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
import { myRecordings } from "@/server/modules/engagement/live"
import { createStudentFor } from "@/server/modules/students/students"
import { giveStudentLoginFor } from "@/server/modules/students/profile"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { saveAttendanceFor } from "./attendance"
import { studentAttendance } from "./attendance-stats"
import {
  getSession,
  listSessions,
  saveJoinLinkFor,
  saveSessionNotesFor,
  upcomingOnline,
} from "./sessions"
import { createSlotFor, listSlots, timetableChoices } from "./slots"

const PW = "Test@12345"
const today = campusToday()
const must = <T>(r: { ok: true; data: T } | { ok: false; error: string }) => {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r.data
}

describe("class workflow, physical and online", () => {
  let admin: Context, trainer: Context, student: Context, parent: Context
  let ayesha: string,
    sara: string,
    physical: string,
    online: string,
    zoom: string

  async function login(email: string) {
    const id = `acc-${email}`
    await prisma.authUser.create({
      data: { id, name: email, email, emailVerified: true },
    })
    await prisma.authAccount.create({
      data: {
        id: `cred-${id}`,
        userId: id,
        accountId: id,
        providerId: "credential",
        password: await hashPassword(PW),
      },
    })
    const n = await prisma.user.updateMany({
      where: { email },
      data: { authUserId: id, status: "ACTIVE" },
    })
    if (n.count !== 1) throw new Error(`no portal user for ${email}`)
    return buildContext({ authUserId: id })
  }
  const startNow = (id: string) =>
    prisma.classSession.update({
      where: { id },
      data: {
        startsAt: new Date(Date.now() - 30 * 60_000),
        endsAt: new Date(Date.now() + 90 * 60_000),
      },
    })

  beforeAll(async () => {
    await resetDb()
    await seed(prisma, PW)
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = must(
      await createProgrammeFor(admin, {
        level: 4,
        name: "HNC",
        short: "HNC",
        equivalent: "",
        durationMonths: 12,
        progression: "",
      }),
    )
    const c = must(
      await createCourseFor(admin, {
        code: "HNC-COM",
        name: "HNC Computing",
        programmeId: p.id,
        pathway: "Computing",
        credits: 120,
        units: "",
        status: "Active",
      }),
    )
    const i = must(
      await createIntakeFor(admin, {
        name: "Now",
        start: addDays(today, -10),
        end: addDays(today, 90),
        isOpen: true,
      }),
    )
    const lab = must(
      await createRoomFor(admin, {
        name: "Lab 2",
        type: "Physical",
        capacity: 25,
        location: "Ground",
      }),
    )
    zoom = must(
      await createRoomFor(admin, {
        name: "Zoom 1",
        type: "Online",
        capacity: 100,
        location: "Zoom",
        joinUrl: "https://zoom.us/j/123",
      }),
    ).id
    const b = must(
      await createBatchFor(admin, {
        code: "C1",
        courseId: c.id,
        intakeId: i.id,
        roomId: lab.id,
        mode: "Full-time",
        capacity: 25,
        start: addDays(today, -10),
        end: addDays(today, 90),
      }),
    )
    must(
      await createTrainerFor(admin, {
        name: "Usman Tariq",
        email: "usman@example.com",
        phone: "+92 301 1111111",
        type: "Visiting",
        qualification: "MS CS",
        subjects: "Programming",
        ratePerHour: "2500",
        monthlySalary: "",
        city: "Lahore",
        switches: { "attendance.take": true, "lessons.manage": true },
        batchIds: [b.id],
      }),
    )
    const add = async (n: number, name: string) =>
      must(
        await createStudentFor(admin, {
          name,
          fatherName: "Imran Khan",
          gender: "Female",
          dob: "2005-04-12",
          cnic: `34101-123456${n}-2`,
          phone: "+92 300 1234567",
          email: `s${n}@example.com`,
          address: "House 12",
          city: "Gujranwala",
          country: "Pakistan",
          guardianName: n === 1 ? "Imran Khan" : "",
          guardianRelation: n === 1 ? "Father" : "",
          guardianPhone: n === 1 ? "+92 300 7654321" : "",
          guardianEmail: n === 1 ? "parent@example.com" : "",
          parentPortal: n === 1,
          courseId: c.id,
          batchId: b.id,
          notes: "",
        }),
      ).id
    ayesha = await add(1, "Ayesha Khan")
    sara = await add(2, "Sara Ali")
    must(await giveStudentLoginFor(admin, { studentId: ayesha }))
    const slot = async (
      plus: number,
      start: string,
      end: string,
      roomId: string,
    ) =>
      must(
        await createSlotFor(admin, {
          batchId: b.id,
          day: weekdayFor(addDays(today, plus)),
          start,
          end,
          roomId,
        }),
      ).id
    const s1 = await slot(1, "09:00", "11:00", "")
    const s2 = await slot(2, "14:00", "16:00", zoom)
    const first = async (slotId: string) =>
      (
        await prisma.classSession.findFirstOrThrow({
          where: { slotId },
          orderBy: { startsAt: "asc" },
        })
      ).id
    physical = await first(s1)
    online = await first(s2)
    trainer = await login("usman@example.com")
    student = await login("s1@example.com")
    parent = await login("parent@example.com")
  })

  it("1. admin can give an online room its Zoom / Meet link", async () => {
    const room = await prisma.room.findUniqueOrThrow({ where: { id: zoom } })
    expect(room.joinUrl).toBe("https://zoom.us/j/123")
  })

  it("2. trainer sees the online class on Live classes", async () => {
    expect((await upcomingOnline(trainer)).map((s) => s.id)).toContain(online)
  })

  it("3. physical class: trainer marks, notes save, records reach student and parent", async () => {
    await startNow(physical)
    must(
      await saveAttendanceFor(trainer, {
        sessionId: physical,
        marks: [
          { studentId: ayesha, mark: "Present" },
          { studentId: sara, mark: "Absent" },
        ],
      }),
    )
    must(
      await saveSessionNotesFor(trainer, {
        sessionId: physical,
        topic: "Loops",
        recordingUrl: "",
        notes: "Read chapter 3",
      }),
    )
    expect((await getSession(admin, physical))?.notes).toBe("Read chapter 3")
    expect((await studentAttendance(student, ayesha)).rows).toMatchObject([
      { topic: "Loops", mark: "Present" },
    ])
    expect((await studentAttendance(parent, ayesha)).rows).toHaveLength(1)
  })

  it("4. online class: marks, notes and recording save; the student sees them", async () => {
    await startNow(online)
    must(
      await saveSessionNotesFor(trainer, {
        sessionId: online,
        topic: "Arrays",
        recordingUrl: "https://drive.google.com/x",
        notes: "Homework 2",
      }),
    )
    must(
      await saveAttendanceFor(trainer, {
        sessionId: online,
        marks: [
          { studentId: ayesha, mark: "Late" },
          { studentId: sara, mark: "Absent" },
        ],
      }),
    )
    const a = await studentAttendance(student, ayesha)
    expect(a.counts).toMatchObject({ Present: 1, Late: 1, Absent: 0 })
    expect((await myRecordings(student)).map((r) => r.title)).toEqual([
      "Arrays",
    ])
    expect((await studentAttendance(admin, sara)).rate).toBe(0)
  })

  it("5. a student cannot mark attendance", async () => {
    expect(
      await saveAttendanceFor(student, {
        sessionId: online,
        marks: [
          { studentId: ayesha, mark: "Present" },
          { studentId: sara, mark: "Present" },
        ],
      }),
    ).toMatchObject({ ok: false })
  })

  it("6. saving attendance mid-class keeps the class live, so late students can still join", async () => {
    const s = (await listSessions(student, { from: today, to: today })).find(
      (x) => x.id === online,
    )
    expect(s?.status).toBe("Live")
  })

  it("7. the record says whether a class was physical or online", async () => {
    const rows = (await studentAttendance(student, ayesha)).rows
    const of = (topic: string) => rows.find((r) => r.topic === topic)
    expect(of("Loops")).toMatchObject({
      online: false,
      room: "Lab 2",
      notes: "Read chapter 3",
    })
    expect(of("Arrays")).toMatchObject({
      online: true,
      room: "Zoom 1",
      notes: "Homework 2",
    })
  })

  it("8. a trainer with no batch sees nobody's classes", async () => {
    must(
      await createTrainerFor(admin, {
        name: "Bilal Ahmed",
        email: "nobatch@example.com",
        phone: "+92 301 2222222",
        type: "Visiting",
        qualification: "MS CS",
        subjects: "Maths",
        ratePerHour: "2500",
        monthlySalary: "",
        city: "Lahore",
        switches: {},
        batchIds: [],
      }),
    )
    const idle = await login("nobatch@example.com")
    expect(await listSlots(idle)).toEqual([])
    expect(
      await listSessions(idle, {
        from: addDays(today, -30),
        to: addDays(today, 90),
      }),
    ).toEqual([])
    expect(await getSession(idle, online)).toBeNull()
    expect(await timetableChoices(idle)).toMatchObject({
      batches: [],
      trainers: [],
    })
  })

  it("9. a trainer adds a meeting link and the student can join with it", async () => {
    const meet = "https://meet.google.com/abc-defg-hij"
    const next = await prisma.classSession.findFirstOrThrow({
      where: { room: { type: "PHYSICAL" }, startsAt: { gt: new Date() } },
      orderBy: { startsAt: "asc" },
    })
    const listed = await upcomingOnline(trainer, { withoutLink: true })
    expect(listed.find((s) => s.id === next.id)?.joinUrl).toBeNull()
    const seen = async () =>
      (await upcomingOnline(student)).find((s) => s.id === next.id)?.joinUrl
    expect(await seen()).toBeUndefined()

    const save = (ctx: Context, joinUrl: string, later = false) =>
      saveJoinLinkFor(ctx, { sessionId: next.id, joinUrl, later })
    expect(await save(student, meet)).toMatchObject({ ok: false })
    expect(await save(trainer, "javascript:alert(1)")).toMatchObject({
      ok: false,
    })
    expect(
      must(await save(trainer, "meet.google.com/abc-defg-hij")),
    ).toMatchObject({ classes: 1 })
    expect(await seen()).toBe(meet)
    expect(
      await prisma.notification.count({
        where: { link: "/student/live-classes" },
      }),
    ).toBe(1)

    // The same weekly slot's later classes, and only those.
    const { classes } = must(await save(trainer, meet, true))
    expect(classes).toBeGreaterThan(1)
    expect(await prisma.classSession.count({ where: { joinUrl: meet } })).toBe(
      classes,
    )
    must(await save(trainer, "", true))
    expect(await prisma.classSession.count({ where: { joinUrl: meet } })).toBe(
      0,
    )
  })

  it("10. only a trainer of the batch, with the switch on, sets its link", async () => {
    const link = { sessionId: online, joinUrl: "https://zoom.us/j/9" }
    const idle = await buildContext({ authUserId: "acc-nobatch@example.com" })
    expect(await saveJoinLinkFor(idle, link)).toMatchObject({ ok: false })
    const off = { key: "lessons.manage", userId: trainer.viewer!.membershipId }
    await prisma.userSwitch.updateMany({ where: off, data: { enabled: false } })
    expect(await saveJoinLinkFor(trainer, link)).toMatchObject({ ok: false })
    await prisma.userSwitch.updateMany({ where: off, data: { enabled: true } })
  })
})
