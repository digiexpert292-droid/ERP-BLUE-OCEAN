import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeAccount, makeTenant } from "@/test/factories"

async function makeTenantWithRole(slug: string) {
  const tenant = await makeTenant(slug)
  return prisma.role.create({
    data: { tenantId: tenant.id, key: "trainer", label: "Trainer" },
  })
}

function makeMembership(
  role: { id: string; tenantId: string },
  authUserId: string,
  email = "ayesha@test.pk",
) {
  return prisma.user.create({
    data: {
      tenantId: role.tenantId,
      roleId: role.id,
      authUserId,
      name: "Ayesha Khan",
      email,
    },
  })
}

describe("accounts and memberships", () => {
  beforeEach(resetDb)

  it("allows one membership per account per institute", async () => {
    const role = await makeTenantWithRole("greenvalley")
    const account = await makeAccount("ayesha@test.pk")
    await makeMembership(role, account.id)

    await expect(
      makeMembership(role, account.id, "ayesha.second@test.pk"),
    ).rejects.toMatchObject({ code: "P2002" })
  })

  it("lets one account join two institutes", async () => {
    const greenValley = await makeTenantWithRole("greenvalley")
    const skillUp = await makeTenantWithRole("skillup")
    const account = await makeAccount("ayesha@test.pk")

    await makeMembership(greenValley, account.id)
    await makeMembership(skillUp, account.id)

    expect(await prisma.user.count({ where: { authUserId: account.id } })).toBe(
      2,
    )
  })

  it("links platform staff to an account with a platform role", async () => {
    const account = await makeAccount("owner@test.pk")
    await prisma.platformStaff.create({
      data: { authUserId: account.id, role: "PLATFORM_OWNER" },
    })

    await expect(
      prisma.platformStaff.create({
        data: { authUserId: account.id, role: "PLATFORM_SUPPORT" },
      }),
    ).rejects.toMatchObject({ code: "P2002" })
  })
})
