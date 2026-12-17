import { beforeEach, describe, expect, it, vi } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { tenants } from "@/lib/institutes"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"
import { saveLogoFor } from "./branding"

vi.mock("next/cache", () => ({ updateTag: vi.fn() }))

const seeded = tenants[0]!

const institute = () =>
  prisma.tenant.findUniqueOrThrow({ where: { id: INSTITUTE_ID } })

async function memberWithRole(roleKey: string) {
  const account = await makeAccount(`${roleKey}@test.local`)
  const role = await prisma.role.findFirstOrThrow({ where: { key: roleKey } })
  await prisma.user.create({
    data: {
      tenantId: INSTITUTE_ID,
      authUserId: account.id,
      name: "Test Member",
      email: account.email,
      status: "ACTIVE",
      roleId: role.id,
    },
  })
  return buildContext({ authUserId: account.id })
}

describe("saveLogo", () => {
  let superAdmin: Context
  const key = (area: string) =>
    `tenant/${INSTITUTE_ID}/${area}/abcdef123456-logo.png`

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    superAdmin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("puts an uploaded logo in place and hands back the old one", async () => {
    const first = await saveLogoFor(superAdmin, { logoKey: key("brand") })
    expect(first).toEqual({
      ok: true,
      data: {
        slug: "blue-ocean",
        logo: `/api/brand/${key("brand")}`,
        oldKey: null,
      },
    })
    expect((await institute()).branding).toMatchObject({
      logo: `/api/brand/${key("brand")}`,
      displayName: seeded.branding.displayName,
    })

    const removed = await saveLogoFor(superAdmin, { logoKey: null })
    expect(removed).toMatchObject({
      ok: true,
      data: { logo: "/logo.png", oldKey: key("brand") },
    })
    expect(await prisma.auditLog.count()).toBe(2)
  })

  it("refuses a file from another area and roles without settings access", async () => {
    expect(await saveLogoFor(superAdmin, { logoKey: key("media") })).toEqual({
      ok: false,
      error: "Upload the logo again.",
    })
    const coordinator = await memberWithRole("coordinator")
    expect(
      await saveLogoFor(coordinator, { logoKey: key("brand") }),
    ).toMatchObject({ ok: false })
    expect((await institute()).branding).toMatchObject({
      logo: seeded.branding.logo,
    })
  })
})
