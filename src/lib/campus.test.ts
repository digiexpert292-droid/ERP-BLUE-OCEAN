import { describe, expect, it } from "vitest"
import { campusLabel, showCampusSwitcher } from "@/lib/campus"
import { tenantBySlug } from "@/lib/mock/tenants"

const blueOcean = tenantBySlug("blue-ocean")!.campuses
const apex = tenantBySlug("apex-college")!.campuses

describe("showCampusSwitcher", () => {
  it("hides the switcher for a single-campus institute", () => {
    expect(showCampusSwitcher(apex, true)).toBe(false)
  })

  it("shows it for staff who can see every campus", () => {
    expect(showCampusSwitcher(blueOcean, true)).toBe(true)
  })

  it("hides it for staff tied to one campus", () => {
    expect(showCampusSwitcher(blueOcean, false)).toBe(false)
  })
})

describe("campusLabel", () => {
  it("names the all-campuses view", () => {
    expect(campusLabel(blueOcean, "all")).toBe("All campuses")
  })

  it("names one campus", () => {
    expect(campusLabel(blueOcean, "boc-gjw")).toBe("Gujranwala")
  })
})
