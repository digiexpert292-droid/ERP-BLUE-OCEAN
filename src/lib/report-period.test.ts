import { describe, expect, it } from "vitest"
import { reportFilter } from "./report-period"

describe("reportFilter", () => {
  it("reads a batch and dates, and ignores what is not one", () => {
    expect(
      reportFilter({ batch: "b1", from: "2026-11-01", to: "soon" }),
    ).toEqual({ batchId: "b1", from: "2026-11-01" })
    expect(reportFilter({ batch: ["x"], from: "2026-99-99" })).toEqual({})
  })

  it("swaps dates given the wrong way round", () => {
    expect(reportFilter({ from: "2026-12-01", to: "2026-11-01" })).toEqual({
      from: "2026-11-01",
      to: "2026-12-01",
    })
  })
})
