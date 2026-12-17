import { describe, expect, it } from "vitest"
import { permissionForPath } from "@/lib/nav-permissions"

describe("permissionForPath", () => {
  it("uses the longest matching prefix", () => {
    expect(permissionForPath("/admin/finance/challans")).toBe("fees")
    expect(permissionForPath("/admin/finance/payroll")).toBe("expenses")
    expect(permissionForPath("/admin/settings/grading")).toBe("exams")
    expect(permissionForPath("/admin/settings/templates")).toBe("settings")
  })

  it("matches whole path parts only", () => {
    expect(permissionForPath("/admin/roles/users")).toBe("users")
    expect(permissionForPath("/admin/rolesx")).toBeNull()
  })

  it("leaves screens for everyone open", () => {
    expect(permissionForPath("/admin")).toBeNull()
    expect(permissionForPath("/admin/messages")).toBeNull()
  })
})
