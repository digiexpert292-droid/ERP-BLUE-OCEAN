import { describe, expect, it } from "vitest"
import { setupProgress, setupSteps } from "@/lib/setup-rules"

describe("setupProgress", () => {
  it("starts at the first step with nothing done", () => {
    expect(setupProgress([])).toEqual({
      done: 0,
      total: 8,
      required: 7,
      requiredDone: 0,
      next: "profile",
      complete: false,
    })
  })

  it("is complete when only the optional fee step is left", () => {
    const allButFees = setupSteps.map((s) => s.id).filter((id) => id !== "fees")
    const p = setupProgress(allButFees)
    expect(p.complete).toBe(true)
    expect(p.next).toBe("fees")
  })

  it("has no next step once everything is done", () => {
    expect(setupProgress(setupSteps.map((s) => s.id)).next).toBeUndefined()
  })
})
