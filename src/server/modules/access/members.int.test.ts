import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createStaffFor } from "@/server/modules/staff/staff"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { listMembers, saveMemberAccessFor } from "./members"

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
})
