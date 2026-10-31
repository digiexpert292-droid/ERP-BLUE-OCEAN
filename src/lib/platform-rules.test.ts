import { describe, expect, it } from "vitest"
import {
  monthlyBill,
  suggestSubdomain,
  tenantStatusLabel,
  toggleModule,
  trialDaysLeft,
  usagePercent,
  usageTone,
} from "@/lib/platform-rules"

describe("monthlyBill", () => {
  it("charges per active student above the minimum", () => {
    expect(monthlyBill("starter", 150)).toBe(22_500)
  })

  it("never charges less than the plan minimum", () => {
    expect(monthlyBill("starter", 50)).toBe(15_000)
  })

  it("adds add-ons on top", () => {
    expect(monthlyBill("growth", 1800, 5000)).toBe(455_000)
  })
})

describe("toggleModule", () => {
  it("switches off everything that depends on a module", () => {
    expect(toggleModule(["core", "lms", "assessments"], "lms", false)).toEqual([
      "core",
    ])
  })

  it("switches on the modules a module needs", () => {
    const on = toggleModule(["core"], "assessments", true)
    expect(on).toContain("lms")
    expect(on).toContain("assessments")
  })

  it("follows dependencies more than one deep", () => {
    const on = toggleModule(["core"], "storefront", true)
    expect(on).toContain("lms")
    expect(on).toContain("fees")
  })

  it("never removes core", () => {
    expect(toggleModule(["core", "lms"], "core", false)).toContain("core")
  })
})

describe("usage", () => {
  it("rounds the share of a limit", () => {
    expect(usagePercent(1700, 1800)).toBe(94)
  })

  it("treats a zero limit as unused", () => {
    expect(usagePercent(5, 0)).toBe(0)
  })

  it("turns red from 90%", () => {
    expect(usageTone(94)).toBe("danger")
    expect(usageTone(80)).toBe("warning")
    expect(usageTone(40)).toBe("success")
  })
})

describe("trialDaysLeft", () => {
  it("counts days to the end of the trial", () => {
    expect(trialDaysLeft("2026-11-10", "2026-10-28")).toBe(13)
  })

  it("never goes below zero", () => {
    expect(trialDaysLeft("2026-10-01", "2026-10-28")).toBe(0)
  })
})

describe("tenantStatusLabel", () => {
  it("names every status for people", () => {
    expect(tenantStatusLabel.past_due).toBe("Past due")
    expect(tenantStatusLabel.trial).toBe("Trial")
  })
})

describe("suggestSubdomain", () => {
  it("keeps only lowercase letters and digits", () => {
    expect(suggestSubdomain("Green Valley School", ["greenvalley"])).toBe(
      "greenvalleyschool",
    )
    expect(suggestSubdomain("Al-Noor Academy (KSA)", [])).toBe(
      "alnooracademyksa",
    )
  })

  it("adds a number when the name is taken", () => {
    expect(suggestSubdomain("Apex", ["apex"])).toBe("apex2")
    expect(suggestSubdomain("Apex", ["apex", "apex2"])).toBe("apex3")
  })

  it("never goes over 20 characters", () => {
    const long = "International Institute of Modern Sciences"
    expect(suggestSubdomain(long, [])).toHaveLength(20)
    expect(suggestSubdomain(long, [suggestSubdomain(long, [])]).length).toBe(20)
  })
})
