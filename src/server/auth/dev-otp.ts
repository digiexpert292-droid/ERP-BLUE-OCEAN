import "server-only"
import { sendEmail } from "@/server/integrations/email"

// Sign-in codes (2FA). They go out through the email sender (Resend when
// RESEND_API_KEY is set). In development the last code per email is also
// kept here so the sign-in screen can show it.

const codes = new Map<string, string>()

export async function sendDevOtp(email: string, otp: string) {
  if (process.env.NODE_ENV !== "production") {
    codes.set(email.toLowerCase(), otp)
    console.info(`[dev] sign-in code for ${email}: ${otp}`)
  }
  const result = await sendEmail({
    to: email,
    subject: "Your Blue Ocean sign-in code",
    text: `Your sign-in code is ${otp}. It expires in a few minutes.`,
  })
  if (process.env.NODE_ENV === "production" && result.status !== "SENT")
    throw new Error("The sign-in code could not be sent. Try again.")
}

/** The last code sent to this email (development only). */
export function lastDevOtp(email: string): string | null {
  if (process.env.NODE_ENV === "production") return null
  return codes.get(email.toLowerCase()) ?? null
}
