import { describe, expect, it } from "vitest"
import { studentStage } from "@/lib/student-stage"

describe("studentStage", () => {
  it("follows the enrolments for a student in the normal flow", () => {
    expect(studentStage("ENROLLED", [])).toBe("Not enrolled")
    expect(studentStage("ENROLLED", ["CANCELLED"])).toBe("Not enrolled")
    expect(studentStage("ENROLLED", ["PENDING_PAYMENT"])).toBe(
      "Awaiting payment",
    )
    expect(studentStage("ACTIVE", ["ACTIVE", "PENDING_PAYMENT"])).toBe("Active")
    expect(studentStage("ACTIVE", ["COMPLETED"])).toBe("Completed")
  })

  it("keeps a status the office set by hand", () => {
    expect(studentStage("ON_HOLD", ["ACTIVE"])).toBe("On hold")
    expect(studentStage("WITHDRAWN", ["PENDING_PAYMENT"])).toBe("Withdrawn")
    expect(studentStage("COMPLETED", [])).toBe("Completed")
  })
})
