import { describe, expect, it } from "vitest"
import { batchStatusOn, datesInOrder, intakeStatusOn } from "./academic-rules"
import { campusToday } from "./time"

describe("batchStatusOn", () => {
  it("is upcoming before the start, running through the end, then completed", () => {
    expect(batchStatusOn("2026-09-21", "2027-09-20", "2026-09-20")).toBe(
      "Upcoming",
    )
    expect(batchStatusOn("2026-09-21", "2027-09-20", "2026-09-21")).toBe(
      "Running",
    )
    expect(batchStatusOn("2026-09-21", "2027-09-20", "2027-09-20")).toBe(
      "Running",
    )
    expect(batchStatusOn("2026-09-21", "2027-09-20", "2027-09-21")).toBe(
      "Completed",
    )
  })
})

describe("intakeStatusOn", () => {
  it("takes admissions before the start only while open", () => {
    expect(intakeStatusOn("2027-02-08", "2028-02-07", true, "2026-11-23")).toBe(
      "Open for admission",
    )
    expect(
      intakeStatusOn("2027-02-08", "2028-02-07", false, "2026-11-23"),
    ).toBe("Closed")
  })

  it("is running between the dates and closed after the end", () => {
    expect(
      intakeStatusOn("2026-09-21", "2027-09-20", false, "2026-11-23"),
    ).toBe("Running")
    expect(intakeStatusOn("2025-09-21", "2026-09-20", true, "2026-11-23")).toBe(
      "Closed",
    )
  })
})

describe("datesInOrder", () => {
  it("allows the same day and refuses an end before the start", () => {
    expect(datesInOrder("2026-09-21", "2026-09-21")).toBe(true)
    expect(datesInOrder("2026-09-21", "2026-09-20")).toBe(false)
  })
})

describe("campusToday", () => {
  it("uses Pakistan time, which is ahead of UTC", () => {
    expect(campusToday(new Date("2026-11-23T20:00:00Z"))).toBe("2026-11-24")
  })
})
