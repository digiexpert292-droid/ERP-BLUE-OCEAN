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
import { ownChildren, ownStudent } from "./own"
import { createStudentFor } from "./students"

describe("portal headings", () => {
  let admin: Context
  let batchId: string
  let n = 0

  beforeEach(async () => {
    n = 0
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "Higher National Certificate",
      short: "HNC",
      equivalent: "",
      duration: "",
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
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    const b = await createBatchFor(admin, {
      code: "HNC-F90",
      courseId: c.data.id,
      intakeId: i.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: 5,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
  })

  async function student(name: string, userId?: string) {
    n += 1
    const s = await createStudentFor(admin, {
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
      guardianName: "",
      guardianRelation: "",
      guardianPhone: "",
      guardianEmail: "",
      parentPortal: false,
      courseId: "",
      batchId: "",
      notes: "",
    })
    if (!s.ok) throw new Error(s.error)
    if (userId)
      await prisma.student.update({
        where: { id: s.data.id },
        data: { userId },
      })
    return s.data.id
  }

  const seat = (studentId: string, status: "ACTIVE" | "CANCELLED") =>
    prisma.enrolment.create({
      data: { tenantId: admin.tenantId, studentId, batchId, status },
    })

  it("gives a student their own name and current batch", async () => {
    const me = await buildContext({ authUserId: await makeMember("student") })
    const id = await student("Ayesha Khan", me.viewer!.membershipId)
    expect(await ownStudent(me)).toEqual({
      id,
      name: "Ayesha Khan",
      studentNo: expect.any(String),
      batch: null,
    })

    await seat(id, "ACTIVE")
    expect((await ownStudent(me))?.batch).toEqual({
      id: batchId,
      code: "HNC-F90",
      programme: "HNC",
      intake: "Fall 2090",
    })
    expect(await ownStudent(admin)).toBeNull()
  })

  it("ignores a cancelled place", async () => {
    const me = await buildContext({ authUserId: await makeMember("student") })
    const id = await student("Ayesha Khan", me.viewer!.membershipId)
    await seat(id, "CANCELLED")
    expect((await ownStudent(me))?.batch).toBeNull()
  })

  it("lists only a parent's children with portal access", async () => {
    const parent = await buildContext({
      authUserId: await makeMember("parent"),
    })
    const zara = await student("Zara Khan")
    const ali = await student("Ali Khan")
    const hidden = await student("Hamza Khan")
    await student("Someone Else")
    const g = await prisma.guardian.create({
      data: {
        tenantId: admin.tenantId,
        name: "Imran Khan",
        phone: "+92 300 7654321",
        userId: parent.viewer!.membershipId,
      },
    })
    for (const [studentId, portalAccess] of [
      [zara, true],
      [ali, true],
      [hidden, false],
    ] as const)
      await prisma.studentGuardian.create({
        data: {
          tenantId: admin.tenantId,
          studentId,
          guardianId: g.id,
          relation: "Father",
          portalAccess,
        },
      })

    expect((await ownChildren(parent)).map((c) => c.name)).toEqual([
      "Ali Khan",
      "Zara Khan",
    ])
    expect(await ownChildren(admin)).toEqual([])
  })
})
