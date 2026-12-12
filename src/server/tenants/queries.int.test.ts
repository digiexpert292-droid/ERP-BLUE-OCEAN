import { beforeEach, describe, expect, it } from "vitest"
import { seed } from "../../../prisma/seed/seed"
import { tenants } from "@/lib/institutes"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { loadTenant } from "./queries"

describe("loadTenant", () => {
  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
  })

  it("reads Blue Ocean from the database in the app's shape", async () => {
    const t = await loadTenant("blue-ocean")
    const seeded = tenants[0]!

    expect(t).toMatchObject({
      id: seeded.id,
      slug: "blue-ocean",
      type: "academy",
      status: "active",
      planId: seeded.planId,
      branding: seeded.branding,
      settings: seeded.settings,
      limits: seeded.limits,
    })
    expect([...t!.modules].sort()).toEqual([...seeded.modules].sort())
    expect(t!.campuses.map((c) => c.id).sort()).toEqual(
      seeded.campuses.map((c) => c.id).sort(),
    )
  })

  it("shows a saved change", async () => {
    await prisma.tenant.update({
      where: { slug: "blue-ocean" },
      data: { branding: { ...tenants[0]!.branding, displayName: "BO Campus" } },
    })
    expect((await loadTenant("blue-ocean"))!.branding.displayName).toBe(
      "BO Campus",
    )
  })

  it("returns null for an unknown institute", async () => {
    expect(await loadTenant("unknown-institute")).toBeNull()
  })
})
