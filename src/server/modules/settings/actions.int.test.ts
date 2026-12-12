import { beforeEach, describe, expect, it, vi } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { tenants } from "@/lib/institutes"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"
import { saveBrandingFor } from "./branding"

vi.mock("next/cache", () => ({ updateTag: vi.fn() }))

const seeded = tenants[0]!
const valid = {
  displayName: "Blue Ocean Campus",
  legalName: seeded.branding.legalName,
  wordmark: seeded.branding.wordmark,
  tagline: seeded.branding.tagline,
  subline: seeded.branding.subline,
  accent: "teal",
  address: "12 New Street, Lahore",
}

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

describe("saveBranding", () => {
  let superAdmin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    superAdmin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("saves the branding and address, and writes the audit row", async () => {
    const res = await saveBrandingFor(superAdmin, valid)

    expect(res).toEqual({ ok: true, data: { slug: "blue-ocean" } })
    const t = await institute()
    expect(t.branding).toMatchObject({
      displayName: "Blue Ocean Campus",
      accent: "teal",
      logo: seeded.branding.logo,
    })
    expect(t.settings).toMatchObject({
      address: "12 New Street, Lahore",
      currency: seeded.settings.currency,
    })
    const audit = await prisma.auditLog.findMany()
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      module: "settings",
      recordType: "tenant",
      recordId: INSTITUTE_ID,
      summary: "Branding updated",
    })
  })

  it("refuses a role without full settings access", async () => {
    const coordinator = await memberWithRole("coordinator")
    expect(await saveBrandingFor(coordinator, valid)).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect((await institute()).branding).toMatchObject({
      displayName: seeded.branding.displayName,
    })
  })

  it("needs a display name", async () => {
    const res = await saveBrandingFor(superAdmin, {
      ...valid,
      displayName: "  ",
    })

    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.fieldErrors?.displayName?.length).toBeGreaterThan(0)
    expect(await prisma.auditLog.count()).toBe(0)
  })
})
