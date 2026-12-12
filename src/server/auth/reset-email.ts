import "server-only"
import { sendEmail } from "@/server/integrations/email"

// Forgot password: Better Auth makes the one-time link and calls this to send
// it. In development the last link per email is also kept, so the forgot
// password screen can show it while email is not set up.

const links = new Map<string, string>()

export async function sendResetLink(email: string, name: string, url: string) {
  if (process.env.NODE_ENV !== "production") {
    links.set(email.toLowerCase(), url)
    console.info(`[dev] password reset link for ${email}: ${url}`)
  }
  await sendEmail({
    to: email,
    subject: "Reset your Blue Ocean password",
    text: [
      `Hello ${name},`,
      "",
      "Open this link to choose a new password:",
      url,
      "",
      "The link works once and expires in 30 minutes. If you did not ask for this, ignore this email.",
    ].join("\n"),
  })
}

/** The last reset link sent to this email (development only). */
export function lastDevResetLink(email: string): string | null {
  if (process.env.NODE_ENV === "production") return null
  return links.get(email.toLowerCase()) ?? null
}
