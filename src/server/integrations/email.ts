import "server-only"

// One way out for email. With BREVO_API_KEY set it sends through Brevo;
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

const API_URL = "https://api.brevo.com/v3/smtp/email"
const DEFAULT_FROM = "Blue Ocean <no-reply@studyblueocean.com>"
const TIMEOUT_MS = 10_000

const apiKey = () => process.env.BREVO_API_KEY?.trim()

export const emailReady = () => Boolean(apiKey())

/** Splits "Name <address>" (or a bare address) into what Brevo expects. */
export function parseSender(from: string): { name?: string; email: string } {
  const match = from.trim().match(/^(.*)<([^<>]+)>$/)
  if (!match) return { email: from.trim() }
  const name = match[1].trim().replace(/^"(.*)"$/, "$1")
  return { ...(name ? { name } : {}), email: match[2].trim() }
}

export async function sendEmail(input: EmailInput): Promise<EmailResult> {
  const key = apiKey()
  if (!key) {
    if (process.env.NODE_ENV !== "test")
      console.info(`[email:dev] to=${input.to} subject="${input.subject}"`)
    return { status: "LOGGED" }
  }
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "api-key": key,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: parseSender(process.env.EMAIL_FROM || DEFAULT_FROM),
        to: [{ email: input.to }],
        subject: input.subject,
        textContent: input.text,
        ...(input.html ? { htmlContent: input.html } : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const data = (await response.json().catch(() => null)) as {
      messageId?: string
      message?: string
    } | null
    if (!response.ok)
      return failed(data?.message || `Brevo answered ${response.status}`)
    return { status: "SENT", providerId: data?.messageId }
  } catch (e) {
    return failed(e instanceof Error ? e.message : "Send failed")
  }
}

/** Also logged, because sign-in and reset emails keep no delivery record. */
function failed(error: string): EmailResult {
  console.error(`[email] not sent: ${error}`)
  return { status: "FAILED", error: error.slice(0, 255) }
}
