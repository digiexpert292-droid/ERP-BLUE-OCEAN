import { describe, expect, it } from "vitest"
import {
  gatePassStatus,
  nextComplaintStatus,
  visitorStatus,
} from "@/lib/frontoffice-rules"

describe("visitorStatus", () => {
  const v = { inAt: "2026-11-10 09:00" }
  it("is on site until the limit, then overstayed", () => {
    expect(visitorStatus(v, "2026-11-10 11:59")).toBe("On site")
    expect(visitorStatus(v, "2026-11-10 12:01")).toBe("Overstayed")
    expect(visitorStatus(v, "2026-11-10 10:00", 30)).toBe("Overstayed")
  })
  it("is left once checked out", () => {
    expect(
      visitorStatus({ ...v, outAt: "2026-11-10 09:30" }, "2026-11-10 15:00"),
    ).toBe("Left")
  })
})

describe("gatePassStatus", () => {
  const p = { date: "2026-11-10", from: "10:00", until: "12:00" }
  it("is valid inside the window", () => {
    expect(gatePassStatus(p, "2026-11-10 10:00")).toBe("Valid")
    expect(gatePassStatus(p, "2026-11-10 12:00")).toBe("Valid")
  })
  it("expires after the return time", () => {
    expect(gatePassStatus(p, "2026-11-10 12:01")).toBe("Expired")
  })
  it("is not yet valid before the window or on a later day", () => {
    expect(gatePassStatus(p, "2026-11-10 09:59")).toBe("Not yet valid")
    expect(
      gatePassStatus({ ...p, date: "2026-11-11" }, "2026-11-10 11:00"),
    ).toBe("Not yet valid")
  })
  it("is used once the student is back", () => {
    expect(
      gatePassStatus({ ...p, returnedAt: "11:40" }, "2026-11-10 13:00"),
    ).toBe("Used")
  })
})

describe("nextComplaintStatus", () => {
  it("walks the statuses and stops after Closed", () => {
    expect(nextComplaintStatus("Open")).toBe("In progress")
    expect(nextComplaintStatus("In progress")).toBe("Resolved")
    expect(nextComplaintStatus("Resolved")).toBe("Closed")
    expect(nextComplaintStatus("Closed")).toBeNull()
  })
})
