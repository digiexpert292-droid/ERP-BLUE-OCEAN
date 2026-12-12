import { beforeEach, describe, expect, it } from "vitest"
import type { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeTenant } from "@/test/factories"
import { forTenant } from "./tenant-scope"

const A = "alpha"
const B = "bravo"

let roleA: { id: string }
let roleB: { id: string }

beforeEach(async () => {
  await resetDb()
  await makeTenant(A)
  await makeTenant(B)
  roleA = await prisma.role.create({
    data: { tenantId: A, key: "trainer", label: "Trainer A" },
  })
  roleB = await prisma.role.create({
    data: { tenantId: B, key: "trainer", label: "Trainer B" },
  })
})

describe("forTenant — reads", () => {
  it("findMany returns only the institute's own rows", async () => {
    const roles = await forTenant(A).role.findMany()
    expect(roles.map((r) => r.id)).toEqual([roleA.id])
  })

  it("findUnique on another institute's id returns null", async () => {
    expect(
      await forTenant(A).role.findUnique({ where: { id: roleB.id } }),
    ).toBeNull()
  })

  it("count and aggregate see only the institute's rows", async () => {
    expect(await forTenant(A).role.count()).toBe(1)
    const agg = await forTenant(A).role.aggregate({ _count: { _all: true } })
    expect(agg._count._all).toBe(1)
  })
})

describe("forTenant — writes", () => {
  it("update of another institute's id fails and changes nothing", async () => {
    await expect(
      forTenant(A).role.update({
        where: { id: roleB.id },
        data: { label: "Hacked" },
      }),
    ).rejects.toMatchObject({ code: "P2025" })

    const b = await prisma.role.findUniqueOrThrow({ where: { id: roleB.id } })
    expect(b.label).toBe("Trainer B")
  })

  it("delete of another institute's id fails and B keeps its row", async () => {
    await expect(
      forTenant(A).role.delete({ where: { id: roleB.id } }),
    ).rejects.toMatchObject({ code: "P2025" })
    expect(await prisma.role.count({ where: { tenantId: B } })).toBe(1)
  })

  it("deleteMany({}) deletes only the institute's rows", async () => {
    const { count } = await forTenant(A).role.deleteMany({})
    expect(count).toBe(1)
    expect(await prisma.role.count({ where: { tenantId: B } })).toBe(1)
  })

  it("updateMany({}) changes only the institute's rows", async () => {
    await forTenant(A).role.updateMany({ data: { label: "Renamed" } })
    const b = await prisma.role.findUniqueOrThrow({ where: { id: roleB.id } })
    expect(b.label).toBe("Trainer B")
  })

  it("create without tenantId stores the institute's id", async () => {
    const data = { key: "accounts", label: "Accounts" }
    const role = await forTenant(A).role.create({
      data: data as Prisma.RoleUncheckedCreateInput,
    })
    expect(role.tenantId).toBe(A)
  })

  it("upsert aimed at another institute's id never touches that row", async () => {
    const role = await forTenant(A).role.upsert({
      where: { id: roleB.id },
      update: { label: "Hacked" },
      create: { tenantId: A, key: "hr", label: "HR" },
    })
    expect(role.tenantId).toBe(A)
    expect(role.id).not.toBe(roleB.id)
    const b = await prisma.role.findUniqueOrThrow({ where: { id: roleB.id } })
    expect(b.label).toBe("Trainer B")
  })

  it("createMany stores the institute's id on every row", async () => {
    const rows = [
      { key: "hr", label: "HR" },
      { key: "front_desk", label: "Front desk" },
    ]
    await forTenant(A).role.createMany({
      data: rows as Prisma.RoleCreateManyInput[],
    })
    expect(await prisma.role.count({ where: { tenantId: A } })).toBe(3)
    expect(await prisma.role.count({ where: { tenantId: B } })).toBe(1)
  })
})

describe("forTenant — refuses another institute's id", () => {
  it("rejects a create that names another institute", async () => {
    await expect(
      forTenant(A).role.create({
        data: { tenantId: B, key: "hr", label: "HR" },
      }),
    ).rejects.toThrow(/another institute/)
    expect(await prisma.role.count({ where: { tenantId: B } })).toBe(1)
  })

  it("rejects a filter on another institute", async () => {
    await expect(
      forTenant(A).role.findMany({ where: { tenantId: B } }),
    ).rejects.toThrow(/another institute/)
  })

  it("rejects an update that moves a row to another institute", async () => {
    await expect(
      forTenant(A).role.update({
        where: { id: roleA.id },
        data: { tenantId: B },
      }),
    ).rejects.toThrow(/another institute/)
  })
})

describe("forTenant — transactions and other models", () => {
  it("scopes queries inside an interactive transaction", async () => {
    const roles = await forTenant(A).$transaction((tx) => tx.role.findMany())
    expect(roles.map((r) => r.id)).toEqual([roleA.id])
  })

  it("leaves shared models without a tenantId unscoped", async () => {
    await prisma.permission.create({
      data: { key: "students", label: "Students" },
    })
    expect(await forTenant(A).permission.count()).toBe(1)
  })
})
