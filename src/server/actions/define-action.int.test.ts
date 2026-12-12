import { beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { SEED_ACCOUNTS, seed } from "../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import type { TenantTx } from "@/server/db/tenant-scope"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"
import { runAction, type ActionOptions } from "./define-action"

// A small real action: rename a role. Settings › full access is needed.
const renameRole = {
  input: z.object({ key: z.string(), label: z.string().trim().min(2) }),
  module: "core",
  permission: { module: "settings", level: "full" },
  audit: (input, data) => ({
    action: "update",
    module: "settings",
    recordType: "role",
    recordId: data.id,
    summary: `Role renamed to ${input.label}`,
  }),
} satisfies ActionOptions<
  z.ZodObject<{ key: z.ZodString; label: z.ZodString }>,
  { id: string }
>

const handler = async (
  ctx: Context & { tx: TenantTx },
  input: { key: string; label: string },
) => {
  const role = await ctx.tx.role.findFirstOrThrow({ where: { key: input.key } })
  await ctx.tx.role.update({
    where: { id: role.id },
    data: { label: input.label },
  })
  return { id: role.id }
}

const rename = (ctx: Context, raw: unknown) =>
  runAction(ctx, renameRole, handler, raw)

const label = (key: string) =>
  prisma.role.findFirstOrThrow({ where: { key } }).then((r) => r.label)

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
  return account.id
}

describe("runAction", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("saves and writes one audit row for valid input", async () => {
    const res = await rename(admin, { key: "trainer", label: "Teacher" })

    expect(res).toEqual({ ok: true, data: { id: expect.any(String) } })
    expect(await label("trainer")).toBe("Teacher")
    const audit = await prisma.auditLog.findMany()
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({
      tenantId: INSTITUTE_ID,
      userId: admin.viewer!.membershipId,
      action: "update",
      module: "settings",
      recordType: "role",
      summary: "Role renamed to Teacher",
    })
  })

  it("returns field errors for invalid input, saves nothing", async () => {
    const res = await rename(admin, { key: "trainer", label: " " })

    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(res.fieldErrors?.label?.length).toBeGreaterThan(0)
    expect(await label("trainer")).toBe("Trainer")
    expect(await prisma.auditLog.count()).toBe(0)
  })

  it("asks a signed-out visitor to sign in", async () => {
    const ctx = await buildContext({ authUserId: null })
    expect(await rename(ctx, { key: "trainer", label: "Teacher" })).toEqual({
      ok: false,
      error: "Please sign in.",
    })
  })

  it("refuses an account with no membership in the institute", async () => {
    const stranger = await makeAccount("stranger@test.local")
    const ctx = await buildContext({ authUserId: stranger.id })
    expect(await rename(ctx, { key: "trainer", label: "Teacher" })).toEqual({
      ok: false,
      error: "You don't have access to this institute.",
    })
  })

  it("refuses a module that is not in the plan", async () => {
    const ctx: Context = {
      ...admin,
      modules: new Set([...admin.modules].filter((m) => m !== "core")),
    }
    expect(await rename(ctx, { key: "trainer", label: "Teacher" })).toEqual({
      ok: false,
      error: "This feature isn't in your plan.",
    })
  })

  it("refuses a role without the needed permission", async () => {
    const ctx = await buildContext({
      authUserId: await memberWithRole("front_desk"),
    })
    expect(await rename(ctx, { key: "trainer", label: "Teacher" })).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(await label("trainer")).toBe("Trainer")
  })

  it("rolls back and hides the error when the handler fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await runAction(
      admin,
      renameRole,
      async (ctx, input) => {
        await handler(ctx, input)
        throw new Error("boom")
      },
      { key: "trainer", label: "Teacher" },
    )

    expect(res).toEqual({
      ok: false,
      error: "Something went wrong. Please try again.",
    })
    expect(await label("trainer")).toBe("Trainer")
    expect(await prisma.auditLog.count()).toBe(0)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})
