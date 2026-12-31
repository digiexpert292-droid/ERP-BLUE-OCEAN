import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { modules } from "@/lib/rbac"
import { accessLevel, blockedModules } from "@/server/guards/guards"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  createRoleFor,
  deleteRoleFor,
  rolesView,
  saveRoleMatrixFor,
  updateRoleFor,
} from "./roles"

const role = (view: Awaited<ReturnType<typeof rolesView>>, key: string) =>
  view.roles.find((r) => r.key === key)!

describe("role permissions", () => {
  let owner: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    owner = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("reads the seeded roles and counts logins", async () => {
    const view = await rolesView(owner)
    expect(view.roles[0]).toMatchObject({ key: "super_admin", custom: false })
    expect(role(view, "super_admin").levels.settings).toBe("full")
    expect(role(view, "admin").levels.settings).toBe("full")
    expect(role(view, "super_admin").users).toBe(1)
  })

  it("saves a change and audits it", async () => {
    const res = await saveRoleMatrixFor(owner, {
      changes: [{ role: "coordinator", module: "fees", level: "view" }],
    })
    expect(res).toEqual({ ok: true, data: { saved: 1 } })
    expect(role(await rolesView(owner), "coordinator").levels.fees).toBe("view")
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
    expect(role(await rolesView(owner), "super_admin").levels.fees).toBe("full")
  })
})

describe("custom roles", () => {
  let owner: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    owner = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  const librarian = {
    name: "Librarian",
    description: "Looks after books and student records.",
    base: "front_desk",
  }

  it("starts as a copy of its base role's permissions", async () => {
    const res = await createRoleFor(owner, librarian)
    expect(res).toEqual({
      ok: true,
      data: { key: "custom_librarian", label: "Librarian" },
    })
    const view = await rolesView(owner)
    const added = role(view, "custom_librarian")
    expect(added).toMatchObject({
      custom: true,
      base: "front_desk",
      baseLabel: "Front Desk",
      portal: "admin",
      users: 0,
    })
    expect(added.levels).toEqual(role(view, "front_desk").levels)
    // The new role is the last card.
    expect(view.roles.at(-1)!.key).toBe("custom_librarian")
  })

  it("takes its own access per module when added and when edited", async () => {
    const none = Object.fromEntries(modules.map((m) => [m.key, "none"]))
    const res = await createRoleFor(owner, {
      ...librarian,
      levels: { ...none, students: "view", events: "full" },
    })
    if (!res.ok) throw new Error(res.error)
    expect(role(await rolesView(owner), res.data.key).levels).toEqual({
      ...none,
      students: "view",
      events: "full",
    })
    await updateRoleFor(owner, {
      key: res.data.key,
      name: "Librarian",
      description: "",
      levels: { events: "none", fees: "view" },
    })
    expect(role(await rolesView(owner), res.data.key).levels).toEqual({
      ...none,
      students: "view",
      fees: "view",
    })
    // The role it started from is untouched.
    expect(role(await rolesView(owner), "front_desk").levels.events).toBe(
      "full",
    )
  })

  it("refuses a name another role has, built-in ones included", async () => {
    await createRoleFor(owner, librarian)
    for (const name of ["librarian", "Front desk"]) {
      const res = await createRoleFor(owner, { ...librarian, name })
      expect(res.ok).toBe(false)
      if (!res.ok)
        expect(res.fieldErrors?.name).toEqual([
          "A role with this name already exists.",
        ])
    }
    const noBase = await createRoleFor(owner, { ...librarian, base: "trainer" })
    expect(noBase.ok).toBe(false)
  })

  it("gives its members its own permissions in its base role's portal", async () => {
    await createRoleFor(owner, librarian)
    await saveRoleMatrixFor(owner, {
      changes: [
        { role: "custom_librarian", module: "fees", level: "none" },
        { role: "custom_librarian", module: "students", level: "view" },
      ],
    })
    const member = await buildContext({
      authUserId: await makeMember("custom_librarian"),
    })
    expect(member.viewer?.role).toBe("front_desk")
    expect(await accessLevel(member, "students")).toBe("view")
    expect(await accessLevel(member, "fees")).toBe("none")
    // The menu hides what the role (or a personal override) shuts off.
    expect(await blockedModules(member)).toContain("fees")
    expect(await blockedModules(member)).not.toContain("students")
    // The built-in role it started from is untouched.
    expect(role(await rolesView(owner), "front_desk").levels.students).toBe(
      "full",
    )
  })

  it("renames a custom role but never a built-in one", async () => {
    await createRoleFor(owner, librarian)
    const res = await updateRoleFor(owner, {
      key: "custom_librarian",
      name: "Library officer",
      description: "",
    })
    expect(res.ok).toBe(true)
    expect(role(await rolesView(owner), "custom_librarian")).toMatchObject({
      label: "Library officer",
      description: "",
    })
    const builtIn = await updateRoleFor(owner, {
      key: "admin",
      name: "Boss",
      description: "",
    })
    expect(builtIn).toMatchObject({
      ok: false,
      error: "Built-in roles can't be renamed or deleted.",
    })
  })

  it("deletes a custom role only when nobody has it", async () => {
    await createRoleFor(owner, librarian)
    await makeMember("custom_librarian")
    const blocked = await deleteRoleFor(owner, { key: "custom_librarian" })
    expect(blocked).toMatchObject({
      ok: false,
      error:
        "1 person has this role. Give them another role under User access first.",
    })
    await prisma.user.deleteMany({
      where: { role: { key: "custom_librarian" } },
    })
    expect(await deleteRoleFor(owner, { key: "custom_librarian" })).toEqual({
      ok: true,
      data: { key: "custom_librarian" },
    })
    expect(
      await prisma.rolePermission.count({
        where: { role: { key: "custom_librarian" } },
      }),
    ).toBe(0)
    expect((await deleteRoleFor(owner, { key: "admin" })).ok).toBe(false)
  })
})
