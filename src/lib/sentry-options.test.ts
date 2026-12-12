import type { ErrorEvent } from "@sentry/nextjs"
import { describe, expect, it } from "vitest"
import { scrubEvent } from "./sentry-options"

describe("scrubEvent", () => {
  it("drops the person, cookies, headers, form data and query", () => {
    const event = {
      type: undefined,
      user: { email: "sara@example.com", ip_address: "1.2.3.4" },
      request: {
        url: "https://campus.studyblueocean.com/admin/students?q=Sara",
        cookies: { bo_session: "x" },
        headers: { authorization: "y" },
        data: { name: "Sara" },
        query_string: "q=Sara",
        method: "POST",
      },
      message: "boom",
    } as ErrorEvent
    const out = scrubEvent(event)
    expect(out.user).toBeUndefined()
    expect(out.request).toEqual({
      url: "https://campus.studyblueocean.com/admin/students",
      method: "POST",
    })
    expect(out.message).toBe("boom")
  })
})
