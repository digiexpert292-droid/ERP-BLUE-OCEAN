import { createAuthClient } from "better-auth/react"
import { twoFactorClient } from "better-auth/client/plugins"

/** Browser-side sign-in calls (same origin as the app). */
export const authClient = createAuthClient({
  plugins: [twoFactorClient()],
})
