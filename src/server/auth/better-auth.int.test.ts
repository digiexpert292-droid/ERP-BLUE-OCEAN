import { beforeEach, describe, expect, it } from "vitest"
import { auth } from "@/server/auth/better-auth"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"

const email = "ayesha@test.pk"
const password = "Test@12345"

describe("Better Auth", () => {
  beforeEach(async () => {
    await resetDb()
    await auth.api.signUpEmail({
      body: { name: "Ayesha Khan", email, password },
    })
  })

  it("signs in with the right password", async () => {
    const res = await auth.api.signInEmail({ body: { email, password } })
    expect(res.token).toBeTruthy()
  })

  it("refuses a wrong password", async () => {
    await expect(
      auth.api.signInEmail({ body: { email, password: "Wrong@12345" } }),
    ).rejects.toThrow()
  })

  it("stores accounts in auth_users with a hashed password", async () => {
    expect(await prisma.authUser.count()).toBe(1)
    const account = await prisma.authAccount.findFirstOrThrow()
    expect(account.password).toBeTruthy()
    expect(account.password).not.toBe(password)
  })
})
