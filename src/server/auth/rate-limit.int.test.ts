import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { beforeEach, describe, expect, it } from "vitest"
import { signInRateLimit } from "@/server/auth/better-auth"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"

// The app's rate limit only runs in production, so this builds a small auth
// instance with the same rules switched on and sends real sign-in requests.
const BASE = "http://localhost:3000"

const auth = betterAuth({
  baseURL: BASE,
  secret: "x".repeat(32),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: true },
  user: { modelName: "authUser" },
  session: { modelName: "authSession" },
  account: { modelName: "authAccount" },
  verification: { modelName: "authVerification" },
  rateLimit: { ...signInRateLimit, enabled: true },
})

const signIn = (ip: string) =>
  auth.handler(
    new Request(`${BASE}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: BASE,
        "x-forwarded-for": ip,
      },
      body: JSON.stringify({ email: "no@test.pk", password: "Wrong@12345" }),
    }),
  )

describe("sign-in rate limit", () => {
  beforeEach(resetDb)

  it("refuses the 11th try from one address within five minutes", async () => {
    for (let i = 0; i < 10; i++)
      expect((await signIn("203.0.113.7")).status).not.toBe(429)
    expect((await signIn("203.0.113.7")).status).toBe(429)
    expect(await prisma.authRateLimit.count()).toBe(1)
  })

  it("counts each address on its own", async () => {
    for (let i = 0; i < 10; i++) await signIn("203.0.113.7")
    expect((await signIn("198.51.100.4")).status).not.toBe(429)
  })
})
