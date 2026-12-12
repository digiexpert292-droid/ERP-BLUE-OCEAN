import { describe, expect, it } from "vitest"
import { changePasswordSchema } from "./auth"

const ok = { current: "Old@12345", password: "New@12345", confirm: "New@12345" }

describe("changePasswordSchema", () => {
  it("accepts a strong new password that matches", () => {
    expect(changePasswordSchema.safeParse(ok).success).toBe(true)
  })

  it("needs the current password", () => {
    expect(changePasswordSchema.safeParse({ ...ok, current: "" }).success).toBe(
      false,
    )
  })

  it("refuses a weak, mismatched or unchanged password", () => {
    const weak = { ...ok, password: "newpass1", confirm: "newpass1" }
    expect(changePasswordSchema.safeParse(weak).success).toBe(false)
    expect(
      changePasswordSchema.safeParse({ ...ok, confirm: "Other@123" }).success,
    ).toBe(false)
    const same = {
      current: "New@12345",
      password: "New@12345",
      confirm: "New@12345",
    }
    expect(changePasswordSchema.safeParse(same).success).toBe(false)
  })
})
