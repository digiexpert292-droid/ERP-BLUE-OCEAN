import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../prisma/seed/seed"
import { roles } from "@/lib/rbac"
import { auth } from "@/server/auth/better-auth"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"

const PASSWORD = "Seed@12345"

const counts = async () => ({
  tenants: await prisma.tenant.count(),
  roles: await prisma.role.count(),
  rolePermissions: await prisma.rolePermission.count(),
  users: await prisma.user.count(),
  accounts: await prisma.authUser.count(),
  platformStaff: await prisma.platformStaff.count(),
})

describe("seed", () => {
  beforeEach(async () => {
    await resetDb()
    await seed(prisma, PASSWORD)
  })

  it("creates only Blue Ocean, with every role", async () => {
    const tenants = await prisma.tenant.findMany()
    expect(tenants.map((t) => t.slug)).toEqual(["blue-ocean"])
    expect(await prisma.role.count()).toBe(roles.length)
  })

  it("is safe to run twice", async () => {
    const before = await counts()
    await seed(prisma, PASSWORD)
    expect(await counts()).toEqual(before)
  })

  it("gives the super admin full settings access", async () => {
    const level = await prisma.rolePermission.findFirstOrThrow({
      where: { role: { key: "super_admin" }, permission: { key: "settings" } },
    })
    expect(level.level).toBe("FULL")
  })

  it("links the super admin to Blue Ocean and the owner to the platform", async () => {
    const { superAdmin, platformOwner } = SEED_ACCOUNTS
    const member = await prisma.user.findFirstOrThrow({
      where: { authUserId: superAdmin.id },
      include: { role: true },
    })
    expect(member.tenantId).toBe("t-blue-ocean")
    expect(member.role.key).toBe("super_admin")
    const staff = await prisma.platformStaff.findUniqueOrThrow({
      where: { authUserId: platformOwner.id },
    })
    expect(staff.role).toBe("PLATFORM_OWNER")
  })

  it("lets the seeded super admin sign in with the seed password", async () => {
    const res = await auth.api.signInEmail({
      body: { email: SEED_ACCOUNTS.superAdmin.email, password: PASSWORD },
    })
    expect(res.token).toBeTruthy()
  })
})
