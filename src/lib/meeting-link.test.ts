import { describe, expect, it } from "vitest"
import { meetingLink } from "./meeting-link"

describe("meetingLink", () => {
  it("takes any web meeting link, with or without https://", () => {
    for (const url of [
      "https://meet.google.com/abc-defg-hij",
      "https://us02web.zoom.us/j/123?pwd=abc",
      "https://teams.microsoft.com/l/meetup-join/x",
    ])
      expect(meetingLink.parse(url)).toBe(url)
    expect(meetingLink.parse(" meet.google.com/abc ")).toBe(
      "https://meet.google.com/abc",
    )
    expect(meetingLink.parse("")).toBe("")
  })

  it("refuses text and unsafe links", () => {
    for (const bad of ["hello", "javascript:alert(1)", "file:///c:/x"])
      expect(meetingLink.safeParse(bad).success).toBe(false)
  })
})
