import { describe, expect, it } from "vitest"
import { defaultMatrix, levelAllows, modules } from "@/lib/rbac"

describe("levelAllows", () => {
  it("lets a granted level cover what an action needs", () => {
    expect(levelAllows("full", "full")).toBe(true)
    expect(levelAllows("full", "view")).toBe(true)
    expect(levelAllows("view", "view")).toBe(true)
    expect(levelAllows("own", "view")).toBe(true)
    expect(levelAllows("view", "full")).toBe(false)
    expect(levelAllows("own", "full")).toBe(false)
    expect(levelAllows("none", "view")).toBe(false)
  })
})

describe("health records permission", () => {
  it("is a row of the matrix, open to admins only by default", () => {
    expect(modules.some((m) => m.key === "health")).toBe(true)
    const m = defaultMatrix()
    expect(m.super_admin.health).toBe("full")
    expect(m.admin.health).toBe("full")
    for (const role of [
      "coordinator",
      "trainer",
      "student",
      "parent",
      "front_desk",
    ] as const)
      expect(m[role].health, role).toBe("none")
  })
})
