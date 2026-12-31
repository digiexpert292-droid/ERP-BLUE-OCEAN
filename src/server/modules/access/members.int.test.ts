import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createStaffFor } from "@/server/modules/staff/staff"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { sendInviteFor } from "./invites"
import {
  createMemberFor,
  listMembers,
  officeRoleChoices,
  saveMemberAccessFor,
} from "./members"
import {
  createRoleFor,
  deleteRoleFor,
  saveRoleMatrixFor,
  updateRoleFor,
} from "./roles"

const staff = {
  name: "Mehwish Akram",
  designation: "Admissions officer",
  department: "Front desk",
  email: "mehwish@example.com",
  phone: "+92 300 1234567",
  joined: "2026-01-05",
  contractEnd: "",
  salary: "85000",
  loginRole: "front_desk",
}
const access = { active: true, overrides: {}, switches: {} }

describe("user access", () => {
  let admin: Context
  let staffUser: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const res = await createStaffFor(admin, staff)
    if (!res.ok) throw new Error(res.error)
    staffUser = (
      await prisma.user.findFirstOrThrow({ where: { email: staff.email } })
    ).id
  })

  it("lists every login from the database", async () => {
    const members = await listMembers(admin)
    expect(members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          email: staff.email,
          role: "front_desk",
          status: "Invited",
          linkedTo: "staff",
          editable: true,
          lastLogin: "Never",
        }),
        expect.objectContaining({ role: "super_admin", editable: false }),
      ]),
    )
  })

  it("changes role, overrides and active state, storing only real overrides", async () => {
    const res = await saveMemberAccessFor(admin, {
      ...access,
      userId: staffUser,
      role: "accounts",
      active: false,
      // fees is already "full" for accounts, so only reports is stored.
      overrides: { fees: "full", reports: "none" },
    })
    expect(res.ok).toBe(true)

    const row = (await listMembers(admin)).find((m) => m.id === staffUser)
    expect(row).toMatchObject({
      role: "accounts",
      status: "Deactivated",
      overrides: { reports: "none" },
      overrideCount: 1,
    })
    expect(
      await prisma.auditLog.findFirst({
        where: { recordId: staffUser, module: "users" },
      }),
    ).toMatchObject({ summary: "Access updated: Mehwish Akram" })

    // Back on: never signed in, so the login is invited again.
    await saveMemberAccessFor(admin, {
      ...access,
      userId: staffUser,
      role: "accounts",
    })
    expect(
      (await listMembers(admin)).find((m) => m.id === staffUser)?.status,
    ).toBe("Invited")
  })

  it("keeps a trainer's role and saves their switches", async () => {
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
      batchIds: [],
    })
    if (!t.ok) throw new Error(t.error)
    const userId = (
      await prisma.user.findFirstOrThrow({
        where: { email: "usman@example.com" },
      })
    ).id

    expect(
      await saveMemberAccessFor(admin, { ...access, userId, role: "admin" }),
    ).toMatchObject({ ok: false, fieldErrors: { role: ["Stays Trainer"] } })

    await saveMemberAccessFor(admin, {
      ...access,
      userId,
      role: "trainer",
      switches: { "attendance.take": false },
    })
    const row = (await listMembers(admin)).find((m) => m.id === userId)
    expect(row).toMatchObject({
      linkedTo: "trainer",
      switches: { "attendance.take": false },
    })
  })

  it("refuses self-edits, super admin, and people without Users & roles", async () => {
    const own = (await listMembers(admin)).find(
      (m) => m.role === "super_admin",
    )!
    expect(
      await saveMemberAccessFor(admin, {
        ...access,
        userId: own.id,
        role: "admin",
      }),
    ).toMatchObject({
      ok: false,
      error: "You can't change your own access. Ask another admin.",
    })
    expect(
      await saveMemberAccessFor(admin, {
        ...access,
        userId: staffUser,
        role: "super_admin",
      }),
    ).toMatchObject({ ok: false })

    const hr = await buildContext({ authUserId: await makeMember("hr") })
    expect(
      await saveMemberAccessFor(hr, {
        ...access,
        userId: staffUser,
        role: "admin",
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })

  it("lets only an admin change access, even with full Users & roles", async () => {
    await createRoleFor(admin, {
      name: "Librarian",
      description: "",
      base: "front_desk",
    })
    const granted = await saveRoleMatrixFor(admin, {
      changes: [{ role: "hr", module: "users", level: "full" }],
    })
    expect(granted.ok).toBe(true)
    const hr = await buildContext({ authUserId: await makeMember("hr") })

    // HR can look, but nothing is editable and every change is refused.
    const seen = await listMembers(hr)
    expect(seen.length).toBeGreaterThan(1)
    expect(seen.some((m) => m.editable)).toBe(false)
    expect(await officeRoleChoices(hr)).toEqual([])
    const before = await prisma.user.count()
    const refused = [
      await saveMemberAccessFor(hr, {
        ...access,
        userId: staffUser,
        role: "admin",
      }),
      await createMemberFor(hr, {
        name: "Nadia Riaz",
        email: "nadia@example.com",
        phone: "+92 301 7654321",
        role: "admin",
      }),
      await sendInviteFor(hr, { userId: staffUser }),
      await saveRoleMatrixFor(hr, {
        changes: [{ role: "hr", module: "fees", level: "full" }],
      }),
      await createRoleFor(hr, {
        name: "Boss",
        description: "",
        base: "admin",
      }),
      await updateRoleFor(hr, {
        key: "custom_librarian",
        name: "Changed",
        description: "",
      }),
      await deleteRoleFor(hr, { key: "custom_librarian" }),
      await createStaffFor(hr, {
        ...staff,
        email: "x@example.com",
        phone: "+92 302 1112223",
      }),
    ]
    for (const r of refused)
      expect(r).toMatchObject({
        ok: false,
        error: "You don't have permission to do this.",
      })
    expect(await prisma.user.count()).toBe(before)

    const manager = await buildContext({
      authUserId: await makeMember("admin"),
    })
    expect(
      await saveMemberAccessFor(manager, {
        ...access,
        userId: staffUser,
        role: "accounts",
      }),
    ).toMatchObject({ ok: true })
  })

  it("offers every office role, the institute's own included", async () => {
    await createRoleFor(admin, {
      name: "Librarian",
      description: "",
      base: "front_desk",
    })
    expect((await officeRoleChoices(admin)).map((r) => r.label)).toEqual([
      "Admin",
      "Academic Coordinator",
      "Accounts Officer",
      "Front Desk",
      "HR Officer",
      "Librarian",
    ])
  })

  it("adds an office login with a role, a custom one included", async () => {
    await createRoleFor(admin, {
      name: "Librarian",
      description: "",
      base: "front_desk",
    })
    const res = await createMemberFor(admin, {
      name: "Nadia Riaz",
      email: "Nadia@Example.com",
      phone: "0301-7654321",
      role: "custom_librarian",
    })
    expect(res.ok).toBe(true)
    const row = (await listMembers(admin)).find(
      (m) => m.email === "nadia@example.com",
    )
    expect(row).toMatchObject({
      role: "custom_librarian",
      roleLabel: "Librarian",
      status: "Invited",
      phone: "+92 301 7654321",
    })
  })

  it("refuses record roles, super admin, a used email and a bad phone", async () => {
    const person = {
      name: "Nadia Riaz",
      email: "nadia@example.com",
      phone: "+92 301 7654321",
    }
    for (const role of ["trainer", "parent", "student", "super_admin"]) {
      const res = await createMemberFor(admin, { ...person, role })
      expect(res.ok).toBe(false)
      if (!res.ok) expect(res.fieldErrors?.role).toBeDefined()
    }
    const taken = await createMemberFor(admin, {
      ...person,
      email: staff.email,
      role: "accounts",
    })
    expect(taken.ok).toBe(false)
    const badPhone = await createMemberFor(admin, {
      ...person,
      phone: "12345",
      role: "accounts",
    })
    expect(badPhone.ok).toBe(false)
    if (!badPhone.ok) expect(badPhone.fieldErrors?.phone).toBeDefined()
  })

  it("moves a login to a custom role but never an office login to a record role", async () => {
    await createRoleFor(admin, {
      name: "Librarian",
      description: "",
      base: "front_desk",
    })
    const moved = await saveMemberAccessFor(admin, {
      ...access,
      userId: staffUser,
      role: "custom_librarian",
    })
    expect(moved.ok).toBe(true)
    const trainer = await saveMemberAccessFor(admin, {
      ...access,
      userId: staffUser,
      role: "trainer",
    })
    expect(trainer.ok).toBe(false)
  })
})
