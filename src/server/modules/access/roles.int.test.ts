import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { rolesView, saveRoleMatrixFor } from "./roles"

describe("role permissions", () => {
  let owner: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    owner = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("reads the seeded matrix and counts logins", async () => {
    const view = await rolesView(owner)
    expect(view.matrix.super_admin.settings).toBe("full")
    expect(view.matrix.admin.settings).toBe("full")
    expect(view.counts.super_admin).toBe(1)
  })

  it("saves a change and audits it", async () => {
    const res = await saveRoleMatrixFor(owner, {
      changes: [{ role: "coordinator", module: "fees", level: "view" }],
    })
    expect(res).toEqual({ ok: true, data: { saved: 1 } })
    expect((await rolesView(owner)).matrix.coordinator.fees).toBe("view")
    expect(
      await prisma.auditLog.count({
        where: { recordType: "role_permissions" },
      }),
    ).toBe(1)
  })

  it("never changes the Super Admin role", async () => {
    const res = await saveRoleMatrixFor(owner, {
      changes: [{ role: "super_admin", module: "fees", level: "none" }],
    })
    expect(res.ok).toBe(false)
    expect((await rolesView(owner)).matrix.super_admin.fees).toBe("full")
  })
})
