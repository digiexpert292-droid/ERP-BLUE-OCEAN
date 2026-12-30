import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  createGuardianFor,
  linkGuardianFor,
  listGuardians,
  setParentPortalFor,
  unlinkGuardianFor,
  updateGuardianFor,
} from "./guardians"

const student = (n: number) => ({
  name: `Student ${n}`,
  fatherName: "Imran Khan",
  gender: "Female",
  dob: "2005-04-12",
  cnic: `34101-123456${n}-2`,
  phone: "+92 300 1234567",
  email: `s${n}@example.com`,
  address: "House 12, Model Town",
  city: "Gujranwala",
  country: "Pakistan",
  guardianName: "",
  guardianRelation: "Father",
  guardianPhone: "",
  guardianEmail: "",
  parentPortal: false,
  courseId: "",
  batchId: "",
  notes: "",
})
const parent = {
  name: "Imran Khan",
  phone: "+92 301 7654321",
  email: "imran@example.com",
  studentId: "",
  relation: "Father",
}

describe("guardians and parents", () => {
  let admin: Context
  let first: string
  let second: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const ids = []
    for (const n of [1, 2]) {
      const res = await createStudentFor(admin, student(n))
      if (!res.ok) throw new Error(res.error)
      ids.push(res.data.id)
    }
    ;[first, second] = ids as [string, string]
  })

  async function addParent(extra: Partial<typeof parent> = {}) {
    const res = await createGuardianFor(admin, { ...parent, ...extra })
    if (!res.ok) throw new Error(res.error)
    return res.data.id
  }

  it("adds a parent with a first child, links a sibling and lists both", async () => {
    const guardianId = await addParent({ studentId: first })
    const res = await linkGuardianFor(admin, {
      guardianId,
      studentId: second,
      relation: "Father",
    })
    expect(res.ok).toBe(true)

    expect(await listGuardians(admin)).toEqual([
      expect.objectContaining({
        name: "Imran Khan",
        relation: "Father",
        portalAccess: false,
        children: [
          expect.objectContaining({ name: "Student 1", studentNo: "BO-0001" }),
          expect.objectContaining({ name: "Student 2", studentNo: "BO-0002" }),
        ],
      }),
    ])
    expect(
      await prisma.studentGuardian.findMany({ select: { isPrimary: true } }),
    ).toEqual([{ isPrimary: true }, { isPrimary: true }])
  })

  it("refuses a repeated phone and a repeated link", async () => {
    const guardianId = await addParent({ studentId: first })
    expect(await createGuardianFor(admin, parent)).toMatchObject({
      ok: false,
      fieldErrors: { phone: ["A parent with this phone already exists."] },
    })
    expect(
      await linkGuardianFor(admin, {
        guardianId,
        studentId: first,
        relation: "Father",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { studentId: ["This student is already linked."] },
    })
  })

  it("unlinks a guardian and makes the next one primary", async () => {
    const father = await addParent({ studentId: first })
    const mother = await addParent({
      name: "Sana Khan",
      phone: "+92 302 1111111",
      email: "",
      studentId: first,
      relation: "Mother",
    })
    expect(
      await unlinkGuardianFor(admin, { guardianId: father, studentId: first }),
    ).toMatchObject({
      ok: true,
    })
    expect(await prisma.studentGuardian.findMany()).toEqual([
      expect.objectContaining({ guardianId: mother, isPrimary: true }),
    ])
  })

  it("turns the parent login on as an invite, off, and on again", async () => {
    const guardianId = await addParent({ studentId: first })

    expect(
      await setParentPortalFor(admin, { guardianId, on: true }),
    ).toMatchObject({ ok: true, data: { toInvite: { name: "Imran Khan" } } })
    const login = await prisma.user.findFirstOrThrow({
      where: { email: "imran@example.com" },
    })
    expect(login).toMatchObject({ status: "INVITED", authUserId: null })
    expect(
      (await prisma.role.findUniqueOrThrow({ where: { id: login.roleId } }))
        .key,
    ).toBe("parent")
    expect((await listGuardians(admin))[0]?.portalAccess).toBe(true)

    // A child linked later is visible to the parent too.
    await linkGuardianFor(admin, {
      guardianId,
      studentId: second,
      relation: "Father",
    })
    expect(
      await prisma.studentGuardian.count({ where: { portalAccess: true } }),
    ).toBe(2)

    expect(
      await setParentPortalFor(admin, { guardianId, on: false }),
    ).toMatchObject({ data: { toInvite: null } })
    expect(
      await prisma.user.findUniqueOrThrow({ where: { id: login.id } }),
    ).toMatchObject({
      status: "DEACTIVATED",
    })
    expect((await listGuardians(admin))[0]?.portalAccess).toBe(false)

    expect(
      await setParentPortalFor(admin, { guardianId, on: true }),
    ).toMatchObject({ data: { toInvite: { userId: login.id } } })
    expect(
      await prisma.user.count({ where: { email: "imran@example.com" } }),
    ).toBe(1)
    expect(
      await prisma.user.findUniqueOrThrow({ where: { id: login.id } }),
    ).toMatchObject({
      status: "INVITED",
    })
  })

  it("needs an email that is not a staff login for the parent login", async () => {
    const noEmail = await addParent({ email: "" })
    expect(
      await setParentPortalFor(admin, { guardianId: noEmail, on: true }),
    ).toMatchObject({
      ok: false,
      error: "Add the parent's email first; the login invite goes there.",
    })
    const staffEmail = await addParent({
      name: "Admin Parent",
      phone: "+92 303 2222222",
      email: SEED_ACCOUNTS.superAdmin.email,
    })
    expect(
      await setParentPortalFor(admin, { guardianId: staffEmail, on: true }),
    ).toMatchObject({
      ok: false,
      error:
        "This email already has a login here. Use another email for the parent.",
    })
  })

  it("edits a parent, keeping their children and their login in step", async () => {
    const guardianId = await addParent({ studentId: first })
    const other = await addParent({
      name: "Asma Bibi",
      phone: "+92 333 0000000",
      email: "",
    })
    expect(
      await updateGuardianFor(admin, {
        id: other,
        name: "Asma Bibi",
        phone: "0301-7654321",
        email: "",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { phone: ["A parent with this phone already exists."] },
    })

    await setParentPortalFor(admin, { guardianId, on: true })
    expect(
      await updateGuardianFor(admin, {
        id: guardianId,
        name: "Imran Ahmed Khan",
        phone: "0302 1111111",
        email: "imran.khan@example.com",
      }),
    ).toMatchObject({ ok: true })
    const g = await prisma.guardian.findUniqueOrThrow({
      where: { id: guardianId },
      include: { user: true, students: true },
    })
    expect(g).toMatchObject({
      name: "Imran Ahmed Khan",
      phone: "+92 302 1111111",
      email: "imran.khan@example.com",
      user: { name: "Imran Ahmed Khan", email: "imran.khan@example.com" },
    })
    expect(g.students).toHaveLength(1)
  })

  it("refuses a trainer", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await createGuardianFor(trainer, parent)).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
