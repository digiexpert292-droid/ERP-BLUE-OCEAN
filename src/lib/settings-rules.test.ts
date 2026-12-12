import { describe, expect, it } from "vitest"
import { defaultMatrix } from "@/lib/rbac"
import {
  customFieldError,
  customRoleFrom,
  fieldKey,
  formatId,
  idFormatError,
  roleNameError,
  structureTemplate,
  withTermOverrides,
  type CustomField,
} from "@/lib/settings-rules"
import { termsFor } from "@/lib/terms"

describe("withTermOverrides", () => {
  it("uses an override and keeps the default for a blank one", () => {
    const t = withTermOverrides(termsFor("school"), {
      trainer: "  ",
      batch: "Group",
    })
    expect(t.trainer).toBe("Teacher")
    expect(t.batch).toBe("Group")
  })
})

describe("structureTemplate", () => {
  it("gives schools their levels", () => {
    expect(structureTemplate("school").map((l) => l.label)).toEqual([
      "Academic session",
      "Term",
      "Class",
      "Section",
      "Subject",
      "Period",
    ])
  })

  it("starts academies at the programme", () => {
    expect(structureTemplate("academy")[0].label).toBe("Programme")
  })
})

describe("fieldKey", () => {
  it("makes a snake_case key", () => {
    expect(fieldKey("Blood group (ABO)")).toBe("blood_group_abo")
  })
})

describe("customFieldError", () => {
  const bloodGroup: CustomField = {
    id: "f1",
    entity: "student",
    label: "Blood group",
    key: "blood_group",
    type: "select",
    options: ["A+", "B+"],
    required: false,
    showOnProfile: true,
  }
  const draft = (patch: Partial<CustomField>) => ({
    entity: "student" as const,
    label: "Blood group",
    type: "text" as const,
    required: false,
    showOnProfile: true,
    ...patch,
  })

  it("refuses built-in names", () => {
    expect(customFieldError(draft({ label: "Name" }), [])).toBe(
      "Name is a built-in field",
    )
  })

  it("refuses a second field with the same name on one entity", () => {
    expect(customFieldError(draft({}), [bloodGroup])).toBe(
      "Student already has a field called Blood group",
    )
  })

  it("allows the same name on another entity", () => {
    expect(customFieldError(draft({ entity: "staff" }), [bloodGroup])).toBe(
      null,
    )
  })

  it("needs two options for a select", () => {
    expect(
      customFieldError(
        draft({ label: "House", type: "select", options: ["Red"] }),
        [],
      ),
    ).toBe("Add at least 2 options")
  })
})

describe("idFormatError", () => {
  it("needs a sequence number", () => {
    expect(idFormatError("{PREFIX}{YYYY}")).toBe(
      "Add {SEQ} so every ID is unique",
    )
  })

  it("refuses unknown parts", () => {
    expect(idFormatError("{PREFIX}{SEQ}{FOO}")).toBe("Unknown part {FOO}")
  })

  it("accepts a valid pattern", () => {
    expect(idFormatError("{PREFIX}{SEQ}")).toBeNull()
  })
})

describe("formatId", () => {
  it("fills every part", () => {
    expect(
      formatId("{PREFIX}{YY}-{SEQ}", {
        prefix: "BO-",
        year: 2026,
        campus: "GJW",
        seq: 42,
        pad: 4,
      }),
    ).toBe("BO-26-0042")
  })
})

describe("customRoleFrom", () => {
  it("copies the base role's permissions under a custom key", () => {
    const matrix = defaultMatrix()
    const role = customRoleFrom("accounts", "Fee Clerk", matrix)
    expect(role.key).toBe("custom_fee_clerk")
    expect(role.permissions.fees).toBe(matrix.accounts.fees)
  })
})

describe("roleNameError", () => {
  it("refuses a name already used, ignoring case and spaces", () => {
    expect(roleNameError("fee  clerk", ["Fee Clerk"])).toBe(
      "A role called fee  clerk already exists",
    )
  })

  it("refuses names under 3 characters", () => {
    expect(roleNameError("HR", [])).toBe("Give the role a name")
  })

  it("accepts a new name", () => {
    expect(roleNameError("Librarian", ["Fee Clerk"])).toBeNull()
  })
})
