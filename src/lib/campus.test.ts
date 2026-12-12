import { describe, expect, it } from "vitest"
import { campusLabel, showCampusSwitcher } from "@/lib/campus"
import { tenantBySlug } from "@/lib/institutes"

const singleCampus = tenantBySlug("blue-ocean")!.campuses
// A second branch the owner might add later.
const blueOcean = [
  ...singleCampus,
  {
    id: "c-lahore",
    tenantId: singleCampus[0]!.tenantId,
    name: "Lahore",
    code: "LHR",
    city: "Lahore",
  },
]

describe("showCampusSwitcher", () => {
  it("hides the switcher for a single-campus institute", () => {
    expect(showCampusSwitcher(singleCampus, true)).toBe(false)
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
