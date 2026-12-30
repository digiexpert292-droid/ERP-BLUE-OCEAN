import { beforeEach, describe, expect, it } from "vitest"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createGuardianFor,
  deleteGuardianFor,
  unlinkGuardianFor,
} from "@/server/modules/guardians/guardians"
import {
  addStaff,
  addStaffWithoutLogin,
  addTrainer,
  must,
} from "@/server/modules/hr/test-world"
import { deleteStaffFor } from "@/server/modules/staff/staff"
import { giveStudentLoginFor } from "@/server/modules/students/profile"
import {
  createStudentFor,
  deleteStudentFor,
} from "@/server/modules/students/students"
import { deleteTrainerFor } from "@/server/modules/trainers/trainers"
import { lmsWorld, type LmsWorld } from "@/test/lms-fixture"

const student = {
  name: "Ayesha Khan",
  fatherName: "Imran Khan",
  gender: "Female",
  dob: "2005-04-12",
  cnic: "34101-7654321-2",
  phone: "+92 300 7654321",
  email: "ayesha.k@example.com",
  address: "House 12, Model Town",
  city: "Gujranwala",
  country: "Pakistan",
  guardianName: "Imran Khan",
  guardianRelation: "Father",
  guardianPhone: "+92 301 7654321",
  guardianEmail: "imran.k@example.com",
  parentPortal: false,
  courseId: "",
  batchId: "",
  notes: "",
}

describe("deleting people", () => {
  let world: LmsWorld
  let admin: Context

  beforeEach(async () => {
    world = await lmsWorld()
    admin = world.admin
  })

  const addStudent = async (over: Partial<typeof student> = {}) =>
    must(await createStudentFor(admin, { ...student, ...over })).id
  const refused = (error: string) => ({
    ok: false,
    error: expect.stringContaining(error),
  })

  it("deletes a student with no history and their login, with an audit row", async () => {
    const id = await addStudent()
    must(await giveStudentLoginFor(admin, { studentId: id }))
    const { userId } = await prisma.student.findUniqueOrThrow({
      where: { id },
    })
    expect(userId).toBeTruthy()

    expect(await deleteStudentFor(admin, { id })).toMatchObject({ ok: true })

    expect(await prisma.student.count({ where: { id } })).toBe(0)
    expect(await prisma.user.count({ where: { id: userId! } })).toBe(0)
    // The parent stays on file; only the link goes.
    const parent = await prisma.guardian.findFirstOrThrow({
      where: { phone: student.guardianPhone },
      include: { students: true },
    })
    expect(parent.students).toEqual([])
    expect(
      await prisma.auditLog.findFirstOrThrow({ where: { action: "delete" } }),
    ).toMatchObject({
      tenantId: INSTITUTE_ID,
      userId: admin.viewer!.membershipId,
      module: "students",
      recordType: "student",
      recordId: id,
      summary: expect.stringContaining("Student deleted: Ayesha Khan (BO-"),
    })
    // The same person can be added again.
    const again = await addStudent()
    must(await giveStudentLoginFor(admin, { studentId: again }))
  })

  it("keeps a student who is enrolled, or whose id is only in an unlinked table", async () => {
    const enrolled = await addStudent({
      courseId: world.computing,
      batchId: world.batchId,
    })
    expect(await deleteStudentFor(admin, { id: enrolled })).toEqual(
      refused("Withdrawn"),
    )
    expect(await prisma.student.count({ where: { id: enrolled } })).toBe(1)

    const other = await addStudent({
      cnic: "34101-7654322-2",
      email: "other@example.com",
    })
    await prisma.fine.create({
      data: {
        tenantId: INSTITUTE_ID,
        studentId: other,
        amount: 500,
        reason: "Late",
        date: new Date("2026-01-05"),
      },
    })
    expect(await deleteStudentFor(admin, { id: other })).toEqual(
      refused("fines on record"),
    )
  })

  it("deletes an unused trainer with their account, and keeps one with a batch", async () => {
    const t = await addTrainer(admin, "Bilal Unused")
    const account = t.ctx.authUserId!
    expect(await deleteTrainerFor(admin, { id: t.recordId })).toMatchObject({
      ok: true,
    })
    expect(await prisma.trainer.count({ where: { id: t.recordId } })).toBe(0)
    expect(await prisma.user.count({ where: { id: t.userId } })).toBe(0)
    expect(await prisma.authUser.count({ where: { id: account } })).toBe(0)

    const busy = await addTrainer(admin, "Sara Busy")
    await prisma.batchTrainer.create({
      data: {
        tenantId: INSTITUTE_ID,
        batchId: world.batchId,
        trainerId: busy.recordId,
      },
    })
    expect(await deleteTrainerFor(admin, { id: busy.recordId })).toEqual(
      refused("Sara Busy has batches on record"),
    )
    expect(await prisma.user.count({ where: { id: busy.userId } })).toBe(1)
  })

  it("keeps an account that belongs to platform staff", async () => {
    const t = await addTrainer(admin, "Platform Person")
    const account = t.ctx.authUserId!
    await prisma.platformStaff.create({
      data: { authUserId: account, active: true, role: "PLATFORM_OWNER" },
    })
    must(await deleteTrainerFor(admin, { id: t.recordId }))
    expect(await prisma.authUser.count({ where: { id: account } })).toBe(1)
  })

  it("deletes unused staff with or without a login, not those who did something", async () => {
    const guard = await addStaffWithoutLogin(admin, "Gul Khan")
    must(await deleteStaffFor(admin, { id: guard.id }))
    const desk = await addStaff(admin, "Desk One")
    must(await deleteStaffFor(admin, { id: desk.recordId }))
    expect(
      await prisma.user.count({
        where: { name: { in: ["Gul Khan", "Desk One"] } },
      }),
    ).toBe(0)

    const worked = await addStaff(admin, "Desk Two")
    must(
      await createStudentFor(worked.ctx, {
        ...student,
        email: "by.desk@example.com",
      }),
    )
    expect(await deleteStaffFor(admin, { id: worked.recordId })).toEqual(
      refused("changes they made in the system"),
    )
  })

  it("deletes a parent only once no student is linked", async () => {
    const studentId = await addStudent({
      guardianName: "",
      guardianPhone: "",
      guardianEmail: "",
    })
    const { id } = must(
      await createGuardianFor(admin, {
        name: "Imran Khan",
        phone: "+92 302 7654321",
        email: "father@example.com",
        studentId,
        relation: "Father",
      }),
    )
    expect(await deleteGuardianFor(admin, { id })).toEqual(
      refused("linked students"),
    )
    must(await unlinkGuardianFor(admin, { guardianId: id, studentId }))
    must(await deleteGuardianFor(admin, { id }))
    expect(await prisma.guardian.count({ where: { id } })).toBe(0)
  })

  it("is for admins only, and never for yourself", async () => {
    const id = await addStudent()
    const hr = await addStaff(admin, "Hina HR", { role: "hr" })
    const desk = await addStaff(admin, "Front Desk", { role: "front_desk" })
    const second = await addStaff(admin, "Second Admin", { role: "admin" })
    const forbidden = {
      ok: false,
      error: "You don't have permission to do this.",
    }
    expect(await deleteStudentFor(desk.ctx, { id })).toEqual(forbidden)
    expect(await deleteStaffFor(hr.ctx, { id: desk.recordId })).toEqual(
      forbidden,
    )
    expect(await prisma.staffMember.count()).toBe(3)
    expect(await deleteStaffFor(second.ctx, { id: second.recordId })).toEqual(
      refused("can't delete yourself"),
    )
    expect(await deleteStudentFor(second.ctx, { id })).toMatchObject({
      ok: true,
    })
    expect(await deleteStudentFor(second.ctx, { id })).toEqual(
      refused("no longer exists"),
    )
  })
})
