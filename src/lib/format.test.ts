import { describe, expect, it } from "vitest"
import { formatMoney, initials } from "@/lib/format"

describe("format", () => {
  it("formats rupees with thousands separators", () => {
    expect(formatMoney(1500, "PKR")).toContain("1,500")
  })

  it("takes the first two initials, titles included", () => {
    expect(initials("Dr. Saima Rauf")).toBe("DS")
  })
})
