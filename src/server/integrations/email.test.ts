import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { emailReady, parseSender, sendEmail } from "./email"

const message = { to: "a@example.com", subject: "Hello", text: "Body" }
const fetchMock = vi.fn()

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubEnv("BREVO_API_KEY", "test-key")
  vi.stubEnv("EMAIL_FROM", "Blue Ocean <hr@example.com>")
  vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("parseSender", () => {
  it("reads a name with an address, and a bare address", () => {
    expect(parseSender("Blue Ocean <hr@example.com>")).toEqual({
      name: "Blue Ocean",
      email: "hr@example.com",
    })
    expect(parseSender('"Blue Ocean" <hr@example.com>').name).toBe("Blue Ocean")
    expect(parseSender(" hr@example.com ")).toEqual({ email: "hr@example.com" })
    expect(parseSender("<hr@example.com>")).toEqual({ email: "hr@example.com" })
  })
})

describe("sendEmail", () => {
  it("only logs when no key is set", async () => {
    vi.stubEnv("BREVO_API_KEY", "")
    expect(emailReady()).toBe(false)
    expect(await sendEmail(message)).toEqual({ status: "LOGGED" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends through Brevo and keeps the message id", async () => {
    fetchMock.mockResolvedValue(reply(201, { messageId: "<1@brevo>" }))
    expect(await sendEmail(message)).toEqual({
      status: "SENT",
      providerId: "<1@brevo>",
    })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://api.brevo.com/v3/smtp/email")
    expect(init.headers["api-key"]).toBe("test-key")
    expect(JSON.parse(init.body)).toEqual({
      sender: { name: "Blue Ocean", email: "hr@example.com" },
      to: [{ email: "a@example.com" }],
      subject: "Hello",
      textContent: "Body",
    })
  })

  it("reports a refusal with Brevo's reason", async () => {
    fetchMock.mockResolvedValue(reply(401, { message: "Key not found" }))
    expect(await sendEmail(message)).toEqual({
      status: "FAILED",
      error: "Key not found",
    })
  })

  it("reports a refusal without a readable body, and a lost connection", async () => {
    fetchMock.mockResolvedValueOnce(new Response("oops", { status: 502 }))
    expect((await sendEmail(message)).error).toBe("Brevo answered 502")
    fetchMock.mockRejectedValueOnce(new Error("timeout"))
    expect(await sendEmail(message)).toEqual({
      status: "FAILED",
      error: "timeout",
    })
  })
})
