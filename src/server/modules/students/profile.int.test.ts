import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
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
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { addStudentNoteFor, getStudent, updateStudentFor } from "./profile"
import { createStudentFor } from "./students"

const details = {
  name: "Ayesha Khan",
  fatherName: "Imran Khan",
  gender: "Female",
  dob: "2005-04-12",
  cnic: "34101-1234567-2",
  phone: "+92 300 1234567",
  email: "ayesha@example.com",
  address: "House 12, Model Town",
  city: "Gujranwala",
  country: "Pakistan",
}
const extra = {
  guardianName: "Imran Khan",
  guardianRelation: "Father",
  guardianPhone: "+92 301 7654321",
  guardianEmail: "imran@example.com",
  parentPortal: true,
  notes: "",
}

describe("student profile", () => {
  let admin: Context
  let id: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })

    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "BTEC Level 4 HNC",
      short: "HNC",
      equivalent: "1st year",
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
      units: "Programming\nNetworking",
      status: "Active",
    })
    if (!c.ok) throw new Error(c.error)
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    const b = await createBatchFor(admin, {
      code: "C1",
      courseId: c.data.id,
      intakeId: i.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: 25,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)

    const s = await createStudentFor(admin, {
      ...details,
      ...extra,
      courseId: c.data.id,
      batchId: b.data.id,
    })
    if (!s.ok) throw new Error(s.error)
    id = s.data.id
  })

  it("reads the record with its enrolment and guardian", async () => {
    expect(await getStudent(admin, id)).toMatchObject({
      studentNo: "BO-0001",
      dob: "2005-04-12",
      dobLabel: "12 Apr 2005",
      gender: "Female",
      status: "Enrolled",
      current: {
        status: "Awaiting payment",
        batch: {
          code: "C1",
          intake: "Fall 2090",
          mode: "Full-time",
          status: "Upcoming",
          room: "—",
        },
        course: {
          name: "HNC Computing",
          units: 2,
          programme: { level: 4, equivalent: "1st year" },
        },
      },
      guardians: [
        { name: "Imran Khan", relation: "Father", portalAccess: true },
      ],
      documents: [],
      notes: [],
    })
    expect(await getStudent(admin, "missing")).toBeNull()
  })

  it("updates the details with an audit row and refuses another student's email", async () => {
    const res = await updateStudentFor(admin, {
      ...details,
      id,
      phone: "+92 333 0000000",
      status: "Active",
    })
    expect(res).toMatchObject({ ok: true, data: { studentNo: "BO-0001" } })
    expect(await getStudent(admin, id)).toMatchObject({
      phone: "+92 333 0000000",
      status: "Active",
    })
    expect(
      await prisma.auditLog.findFirst({
        where: { action: "update", recordId: id },
      }),
    ).toMatchObject({ summary: "Student updated: BO-0001 Ayesha Khan" })

    const other = await createStudentFor(admin, {
      ...details,
      ...extra,
      email: "sara@example.com",
      cnic: "34101-7654321-2",
      courseId: "",
      batchId: "",
    })
    if (!other.ok) throw new Error(other.error)
    expect(
      await updateStudentFor(admin, {
        ...details,
        id: other.data.id,
        status: "Active",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { email: ["A student with this email already exists."] },
    })

    await makeMember("accounts")
    const taken = {
      ...details,
      id: other.data.id,
      email: "accounts@test.local",
      cnic: "34101-7654321-2",
      status: "Active",
    }
    expect(await updateStudentFor(admin, taken)).toMatchObject({
      ok: false,
      fieldErrors: { email: [expect.stringContaining("Accounts Officer")] },
    })
    // A student saved with such an email earlier can still be edited.
    await prisma.student.update({
      where: { id: other.data.id },
      data: { email: "accounts@test.local" },
    })
    expect(await updateStudentFor(admin, taken)).toMatchObject({ ok: true })
  })

  it("adds a staff note with its author, newest first", async () => {
    await addStudentNoteFor(admin, { studentId: id, body: "First call" })
    const res = await addStudentNoteFor(admin, {
      studentId: id,
      body: "  Second call  ",
    })
    expect(res).toMatchObject({ ok: true, data: { text: "Second call" } })

    const profile = await getStudent(admin, id)
    expect(profile?.notes.map((n) => n.text)).toEqual([
      "Second call",
      "First call",
    ])
    expect(profile?.notes[0]?.author).not.toBe("Former staff")
  })

  it("refuses a trainer", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(
      await updateStudentFor(trainer, { ...details, id, status: "Active" }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
