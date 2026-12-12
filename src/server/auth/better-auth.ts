import "server-only"
import { betterAuth, type BetterAuthOptions } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"
import { twoFactor } from "better-auth/plugins"
import { prisma } from "@/server/db/prisma"
import { sendDevOtp } from "./dev-otp"
import { sendResetLink } from "./reset-email"

// Sign-in accounts for Blue Ocean. Better Auth owns accounts, sessions and
// 2FA (tables auth_*); `users` holds what each account may do in the institute.

const THIRTY_DAYS = 60 * 60 * 24 * 30
const MINUTE = 60

// In development the app may start on 3001+ when 3000 is busy; sign-in must
// still work there. Production trusts only BETTER_AUTH_URL.
const devOrigins =
  process.env.NODE_ENV === "development"
    ? [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
      ]
    : []

/**
 * Repeated tries from one address are refused for a while (production only).
 * Counts live in the database so every server instance shares them.
 */
export const signInRateLimit = {
  enabled: process.env.NODE_ENV === "production",
  storage: "database",
  modelName: "authRateLimit",
  customRules: {
    "/sign-in/*": { window: 5 * MINUTE, max: 10 },
    "/two-factor/*": { window: 5 * MINUTE, max: 10 },
    "/request-password-reset": { window: 15 * MINUTE, max: 3 },
    "/reset-password": { window: 15 * MINUTE, max: 5 },
  },
} satisfies BetterAuthOptions["rateLimit"]

export const auth = betterAuth({
  appName: "Blue Ocean Campus",
  trustedOrigins: devOrigins,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Forgot password: a one-time link, valid 30 minutes. Setting a new
    // password signs the account out everywhere else.
    resetPasswordTokenExpiresIn: 30 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) =>
      sendResetLink(user.email, user.name, url),
  },
  user: { modelName: "authUser" },
  session: { modelName: "authSession", expiresIn: THIRTY_DAYS },
  account: { modelName: "authAccount" },
  verification: { modelName: "authVerification" },
  rateLimit: signInRateLimit,
  advanced: { cookiePrefix: "bo" },
  plugins: [
    twoFactor({
      issuer: "Blue Ocean Campus",
      schema: { twoFactor: { modelName: "authTwoFactor" } },
      otpOptions: {
        sendOTP: ({ user, otp }) => sendDevOtp(user.email, otp),
      },
    }),
    // Must stay last: lets server actions set the session cookie.
    nextCookies(),
  ],
})
