import { describe, expect, it } from "vitest"
import { campusGreeting, when } from "@/lib/time"

describe("campusGreeting", () => {
  it("follows the hour in Pakistan, not the server's zone", () => {
    expect(campusGreeting(new Date("2026-12-07T03:00:00Z"))).toBe(
      "Good morning",
    )
    expect(campusGreeting(new Date("2026-12-07T08:00:00Z"))).toBe(
      "Good afternoon",
    )
    expect(campusGreeting(new Date("2026-12-07T13:00:00Z"))).toBe(
      "Good evening",
    )
  })
})

describe("when", () => {
  it("formats a campus date-time as day, month and time", () => {
    expect(when("2026-10-28 13:10")).toBe("28 Oct, 13:10")
  })
})
