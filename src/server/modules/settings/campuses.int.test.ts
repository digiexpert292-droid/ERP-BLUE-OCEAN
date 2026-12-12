import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"
import { OWNER_ONLY, createCampusFor, updateCampusFor } from "./campuses"

const lahore = { name: "Lahore", code: "lhr", city: "Lahore" }

async function admin(): Promise<Context> {
  const account = await makeAccount("admin@test.local")
  const role = await prisma.role.findFirstOrThrow({ where: { key: "admin" } })
  await prisma.user.create({
    data: {
      tenantId: INSTITUTE_ID,
      authUserId: account.id,
      name: "Test Admin",
      email: account.email,
      status: "ACTIVE",
      roleId: role.id,
    },
  })
  return buildContext({ authUserId: account.id })
}

describe("campuses", () => {
  let owner: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    owner = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("starts with one campus", async () => {
    expect(await prisma.campus.count()).toBe(1)
  })

  it("lets the owner add a campus, upper-casing the code, and audits it", async () => {
    const res = await createCampusFor(owner, lahore)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.data).toMatchObject({ name: "Lahore", code: "LHR" })
    expect(await prisma.campus.count()).toBe(2)
    expect(
      await prisma.auditLog.count({ where: { recordType: "campus" } }),
    ).toBe(1)
  })

  it("refuses a code another campus uses", async () => {
    const first = await prisma.campus.findFirstOrThrow()
    const res = await createCampusFor(owner, { ...lahore, code: first.code })
    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.fieldErrors?.code?.length).toBe(1)
  })

  it("lets the owner rename a campus", async () => {
    const first = await prisma.campus.findFirstOrThrow()
    const res = await updateCampusFor(owner, {
      id: first.id,
      name: "Gujranwala Main",
      code: first.code,
      city: first.city,
    })
    expect(res.ok).toBe(true)
    expect(
      (await prisma.campus.findUniqueOrThrow({ where: { id: first.id } })).name,
    ).toBe("Gujranwala Main")
  })

  it("refuses an admin who is not the owner", async () => {
    const res = await createCampusFor(await admin(), lahore)
    expect(res).toEqual({ ok: false, error: OWNER_ONLY })
    expect(await prisma.campus.count()).toBe(1)
  })
})
