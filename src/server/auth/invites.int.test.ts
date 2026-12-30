import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../prisma/seed/seed"
import { auth } from "@/server/auth/better-auth"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { sendInviteFor } from "@/server/modules/access/invites"
import {
  giveStudentLoginFor,
  updateStudentFor,
} from "@/server/modules/students/profile"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  acceptInvite,
  INVITE_INVALID,
  issueInvite,
  readInvite,
} from "./invites"
import { lastDevResetLink } from "./reset-email"

const password = "Strong@123"
const tokenOf = (url: string) => new URL(url).searchParams.get("token")!

describe("invite links and password reset", () => {
  let admin: Context
  let loginId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const role = await prisma.role.findFirstOrThrow({
      where: { key: "accounts" },
    })
    loginId = (
      await prisma.user.create({
        data: {
          tenantId: admin.tenantId,
          name: "Sara Ahmed",
          email: "sara@example.com",
          status: "INVITED",
          roleId: role.id,
        },
      })
    ).id
  })

  it("sets a password from the link, activates the login and signs in", async () => {
    const { url } = await issueInvite(loginId)
    const token = tokenOf(url)
    expect(await readInvite(token)).toEqual({
      name: "Sara Ahmed",
      email: "sara@example.com",
      role: "Accounts Officer",
    })

    expect(await acceptInvite({ token, password, confirm: password })).toEqual({
      ok: true,
      existingAccount: false,
    })
    const login = await prisma.user.findUniqueOrThrow({
      where: { id: loginId },
    })
    expect(login.status).toBe("ACTIVE")
    expect(login.authUserId).toBeTruthy()
    const res = await auth.api.signInEmail({
      body: { email: "sara@example.com", password },
    })
    expect(res.token).toBeTruthy()

    // One use only.
    expect(await readInvite(token)).toBeNull()
    expect(await acceptInvite({ token, password, confirm: password })).toEqual({
      ok: false,
      error: INVITE_INVALID,
    })
  })

  it("replaces the old link and refuses expired or unknown links", async () => {
    const first = tokenOf((await issueInvite(loginId)).url)
    const second = tokenOf((await issueInvite(loginId)).url)
    expect(await readInvite(first)).toBeNull()
    expect(await readInvite("not-a-token")).toBeNull()

    await prisma.authVerification.updateMany({
      where: { identifier: `invite:${loginId}` },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    expect(await readInvite(second)).toBeNull()
  })

  it("refuses a weak password and keeps the link", async () => {
    const token = tokenOf((await issueInvite(loginId)).url)
    const res = await acceptInvite({
      token,
      password: "short",
      confirm: "short",
    })
    expect(res.ok).toBe(false)
    expect(await readInvite(token)).not.toBeNull()
  })

  it("lets only user admins send an invite, and only to invited logins", async () => {
    const sent = await sendInviteFor(admin, { userId: loginId })
    expect(sent.ok && sent.data.url).toContain("/set-password?token=")

    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect((await sendInviteFor(trainer, { userId: loginId })).ok).toBe(false)

    const active = await sendInviteFor(admin, {
      userId: admin.viewer!.membershipId,
    })
    expect(active).toMatchObject({ ok: false })
  })

  it("gives a student a portal login once and reuses it while invited", async () => {
    const s = await createStudentFor(admin, {
      name: "Ayesha Khan",
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: "34101-1234561-2",
      phone: "+92 300 1234567",
      email: "ayesha@example.com",
      address: "House 12",
      city: "Gujranwala",
      country: "Pakistan",
      guardianName: "",
      guardianRelation: "",
      guardianPhone: "",
      guardianEmail: "",
      parentPortal: false,
      courseId: "",
      batchId: "",
      notes: "",
    })
    if (!s.ok) throw new Error(s.error)

    const first = await giveStudentLoginFor(admin, { studentId: s.data.id })
    const again = await giveStudentLoginFor(admin, { studentId: s.data.id })
    if (!first.ok || !again.ok) throw new Error("login")
    expect(again.data.userId).toBe(first.data.userId)
    const login = await prisma.user.findUniqueOrThrow({
      where: { id: first.data.userId },
      include: { role: true, student: true },
    })
    expect(login.status).toBe("INVITED")
    expect(login.role.key).toBe("student")
    expect(login.student?.id).toBe(s.data.id)
  })

  it("gives siblings who share a phone a login each, and keeps both editable", async () => {
    const sibling = (n: number) => ({
      name: `Sibling ${n}`,
      fatherName: "Imran Khan",
      gender: "Male",
      dob: "2005-04-12",
      cnic: `34101-765432${n}-1`,
      phone: "+92 300 7654321",
      email: `sibling${n}@example.com`,
      address: "House 12",
      city: "Gujranwala",
      country: "Pakistan",
    })
    const ids: string[] = []
    for (const n of [1, 2]) {
      const s = await createStudentFor(admin, {
        ...sibling(n),
        guardianName: "",
        guardianRelation: "",
        guardianPhone: "",
        guardianEmail: "",
        parentPortal: false,
        courseId: "",
        batchId: "",
        notes: "",
      })
      if (!s.ok) throw new Error(s.error)
      ids.push(s.data.id)
      expect(
        await giveStudentLoginFor(admin, { studentId: s.data.id }),
      ).toMatchObject({ ok: true })
    }
    expect(
      await updateStudentFor(admin, {
        ...sibling(2),
        id: ids[1],
        address: "House 14",
        status: "Enrolled",
      }),
    ).toMatchObject({ ok: true })
  })

  it("resets a forgotten password with the emailed link", async () => {
    const token = tokenOf((await issueInvite(loginId)).url)
    await acceptInvite({ token, password, confirm: password })

    await auth.api.requestPasswordReset({
      body: { email: "sara@example.com", redirectTo: "/reset-password" },
    })
    const link = lastDevResetLink("sara@example.com")!
    const resetToken = new URL(link).pathname.split("/").at(-1)!
    await auth.api.resetPassword({
      body: { newPassword: "Newer@1234", token: resetToken },
    })

    await expect(
      auth.api.signInEmail({ body: { email: "sara@example.com", password } }),
    ).rejects.toThrow()
    const res = await auth.api.signInEmail({
      body: { email: "sara@example.com", password: "Newer@1234" },
    })
    expect(res.token).toBeTruthy()
  })
})
