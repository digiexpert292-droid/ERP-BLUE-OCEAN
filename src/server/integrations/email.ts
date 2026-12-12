import "server-only"
import { Resend } from "resend"

// One way out for email. With RESEND_API_KEY set it sends through Resend;
// without it (development, tests) the email is only logged — nothing leaves
// the machine.

export type EmailInput = {
  to: string
  subject: string
  html?: string
  text: string
}

export type EmailResult = {
  status: "SENT" | "FAILED" | "LOGGED"
  providerId?: string
  error?: string
}

const DEFAULT_FROM = "Blue Ocean <no-reply@studyblueocean.com>"

export const emailReady = () => Boolean(process.env.RESEND_API_KEY)

let client: Resend | null = null

export async function sendEmail(input: EmailInput): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    if (process.env.NODE_ENV !== "test")
      console.info(`[email:dev] to=${input.to} subject="${input.subject}"`)
    return { status: "LOGGED" }
  }
  client ??= new Resend(key)
  try {
    const { data, error } = await client.emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
    })
    if (error) return { status: "FAILED", error: error.message.slice(0, 255) }
    return { status: "SENT", providerId: data?.id }
  } catch (e) {
    return {
      status: "FAILED",
      error: (e instanceof Error ? e.message : "Send failed").slice(0, 255),
    }
  }
}
