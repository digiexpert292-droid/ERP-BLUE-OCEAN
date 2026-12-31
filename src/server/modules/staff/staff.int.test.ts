import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { addDays, campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { listMembers } from "@/server/modules/access/members"
import { sendInviteFor } from "@/server/modules/access/invites"
import { createRoleFor } from "@/server/modules/access/roles"
import { loadPeople } from "@/server/modules/hr/people"
import { makeMember } from "@/test/factories"
import {
  createStaffFor,
  getStaffMember,
  listStaff,
  updateStaffFor,
} from "./staff"

const member = {
  name: "Mehwish Akram",
  designation: "Admissions officer",
  department: "Front desk",
  email: "Mehwish@example.com",
  phone: "+92 300 1234567",
  joined: "2026-01-05",
  contractEnd: "",
  salary: "85000",
  loginRole: "",
}

describe("staff", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("adds a staff member without a login", async () => {
    const res = await createStaffFor(admin, member)
    expect(res.ok).toBe(true)
    expect(await listStaff(admin)).toEqual([
      expect.objectContaining({
        name: "Mehwish Akram",
        email: "mehwish@example.com",
        department: "Front desk",
        status: "Active",
        salary: 85000,
        login: "No login",
        joined: "05 Jan 2026",
      }),
    ])
    // A record-only membership: on HR and payroll, never invited or listed.
    if (!res.ok) throw new Error(res.error)
    expect(res.data.inviteUserId).toBeNull()
    const record = await prisma.user.findFirstOrThrow({
      where: { email: "mehwish@example.com" },
    })
    expect(record).toMatchObject({ status: "NO_LOGIN", authUserId: null })
    expect(await loadPeople(admin.db)).toEqual([
      expect.objectContaining({ id: record.id, name: "Mehwish Akram" }),
    ])
    expect((await listMembers(admin)).some((m) => m.id === record.id)).toBe(
      false,
    )
    expect(await sendInviteFor(admin, { userId: record.id })).toMatchObject({
      ok: false,
      error: "This person is on HR and payroll only, without a login.",
    })
  })

  it("keeps a record-only member without a login when edited or left", async () => {
    const res = await createStaffFor(admin, member)
    if (!res.ok) throw new Error(res.error)
    const profile = await getStaffMember(admin, res.data.id)
    for (const status of ["Inactive", "Active"] as const) {
      const edit = await updateStaffFor(admin, {
        ...member,
        id: res.data.id,
        ...profile!.form,
        status,
      })
      expect(edit.ok).toBe(true)
    }
    expect(
      await prisma.user.findFirstOrThrow({
        where: { email: "mehwish@example.com" },
        select: { status: true },
      }),
    ).toEqual({ status: "NO_LOGIN" })
    expect(await getStaffMember(admin, res.data.id)).toMatchObject({
      login: "No login",
    })
  })

  it("adds a staff member with an invited login and a role", async () => {
    const res = await createStaffFor(admin, {
      ...member,
      loginRole: "front_desk",
    })
    if (!res.ok) throw new Error(res.error)
    expect(await getStaffMember(admin, res.data.id)).toMatchObject({
      status: "Invited",
      login: "Front Desk",
    })
    const login = await prisma.user.findFirstOrThrow({
      where: { email: "mehwish@example.com" },
    })
    expect(login).toMatchObject({ status: "INVITED", authUserId: null })

    expect(
      await createStaffFor(admin, {
        ...member,
        name: "Other",
        email: "other@example.com",
        loginRole: "accounts",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { phone: ["Someone here already uses this phone."] },
    })
  })

  it("gives a login with one of the institute's own roles", async () => {
    await createRoleFor(admin, {
      name: "Librarian",
      description: "",
      base: "front_desk",
    })
    const res = await createStaffFor(admin, {
      ...member,
      loginRole: "custom_librarian",
    })
    expect(res).toMatchObject({ ok: true, data: { role: "Librarian" } })
    if (!res.ok) return
    expect(await getStaffMember(admin, res.data.id)).toMatchObject({
      login: "Librarian",
    })
    for (const loginRole of ["super_admin", "trainer", "nobody"])
      expect(
        await createStaffFor(admin, {
          ...member,
          email: "y@example.com",
          phone: "+92 302 1112223",
          loginRole,
        }),
      ).toMatchObject({
        ok: false,
        fieldErrors: { loginRole: [expect.any(String)] },
      })
  })

  it("marks a contract ending within 30 days", async () => {
    const soon = addDays(campusToday(), 10)
    await createStaffFor(admin, { ...member, contractEnd: soon })
    expect((await listStaff(admin))[0]).toMatchObject({ endingSoon: true })
    expect(
      await createStaffFor(admin, {
        ...member,
        email: "x@example.com",
        contractEnd: "2025-01-01",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { contractEnd: [expect.any(String)] },
    })
  })

  it("edits a member and turns the login off when inactive", async () => {
    const res = await createStaffFor(admin, {
      ...member,
      loginRole: "front_desk",
    })
    if (!res.ok) throw new Error(res.error)
    const profile = await getStaffMember(admin, res.data.id)
    const edit = await updateStaffFor(admin, {
      ...member,
      id: res.data.id,
      ...profile!.form,
      designation: "Senior admissions officer",
      status: "Inactive",
    })
    expect(edit.ok).toBe(true)
    expect(await getStaffMember(admin, res.data.id)).toMatchObject({
      designation: "Senior admissions officer",
      status: "Inactive",
      login: "Login off",
    })
  })

  it("lets HR add staff but not give them a login role", async () => {
    const hr = await buildContext({ authUserId: await makeMember("hr") })
    expect(await createStaffFor(hr, member)).toMatchObject({ ok: true })
    expect(
      await createStaffFor(hr, {
        ...member,
        email: "boss@example.com",
        phone: "+92 301 0000000",
        loginRole: "admin",
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(
      await prisma.user.count({ where: { email: "boss@example.com" } }),
    ).toBe(0)

    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await createStaffFor(trainer, member)).toMatchObject({ ok: false })
  })
})
