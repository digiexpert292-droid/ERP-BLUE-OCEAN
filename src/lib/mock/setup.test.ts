import { describe, expect, it } from "vitest"
import { customFieldsFor, idFormatsFor, setupDoneFor } from "@/lib/mock/setup"
import { tenants } from "@/lib/mock/tenants"
import { customFieldError, idFormatError } from "@/lib/settings-rules"
import { setupProgress } from "@/lib/setup-rules"

describe("setup sample data", () => {
  it("gives every institute valid ID formats", () => {
    for (const t of tenants) {
      const formats = idFormatsFor(t.slug)
      expect(formats.length).toBeGreaterThan(0)
      for (const f of formats) expect(idFormatError(f.pattern)).toBeNull()
    }
  })

  it("only has custom fields the rules accept", () => {
    for (const t of tenants) {
      const fields = customFieldsFor(t.slug)
      for (const f of fields) {
        const others = fields.filter((o) => o.id !== f.id)
        expect(customFieldError(f, others)).toBeNull()
      }
    }
  })

  it("has SkillUp mid-setup and Blue Ocean finished", () => {
    expect(setupProgress(setupDoneFor("skillup")).complete).toBe(false)
    expect(setupProgress(setupDoneFor("blue-ocean")).complete).toBe(true)
  })
})
