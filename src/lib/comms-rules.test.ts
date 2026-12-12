import { describe, expect, it } from "vitest"
import {
  fillTemplate,
  notificationRuleCatalogue,
  ruleDefinition,
  templateVariables,
  variablesIn,
} from "./comms-rules"

describe("fillTemplate", () => {
  it("fills known variables and leaves unknown ones visible", () => {
    expect(
      fillTemplate("Hi {{student_name}}, {{nope}} {{ amount }}", {
        student_name: "Ali",
        amount: "Rs 5",
      }),
    ).toBe("Hi Ali, {{nope}} Rs 5")
  })
  it("lists the variables a text uses once each", () => {
    expect(variablesIn("{{a}} {{b}} {{a}}")).toEqual(["a", "b"])
  })
})

describe("notification rule catalogue", () => {
  it("has unique keys whose built-in lines use known variables", () => {
    const keys = notificationRuleCatalogue.map((r) => r.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const r of notificationRuleCatalogue)
      for (const v of variablesIn(r.title + r.detail))
        expect(templateVariables).toContain(v)
    expect(ruleDefinition("marks")?.type).toBe("Marks")
    expect(ruleDefinition("x")).toBeUndefined()
  })
})
