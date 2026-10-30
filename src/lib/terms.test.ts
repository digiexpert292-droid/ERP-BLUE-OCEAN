import { describe, expect, it } from "vitest"
import { termKeys, termsFor } from "@/lib/terms"
import type { InstituteType } from "@/lib/tenancy"

const types: InstituteType[] = [
  "academy",
  "school",
  "college",
  "coaching",
  "corporate",
]

describe("termsFor", () => {
  it("keeps today's wording for academies", () => {
    expect(termsFor("academy").trainer).toBe("Trainer")
  })

  it("uses school words for schools", () => {
    const t = termsFor("school")
    expect(t.trainer).toBe("Teacher")
    expect(t.batch).toBe("Section")
    expect(t.enrolment).toBe("Admission")
  })

  it("has every word for every institute type", () => {
    for (const type of types)
      for (const key of termKeys) expect(termsFor(type)[key]).toBeTruthy()
  })
})
