import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { TENANT_MODELS } from "./tenant-models"

function modelsWithTenantId() {
  const schema = readFileSync(
    path.resolve(__dirname, "../../../prisma/schema.prisma"),
    "utf8",
  )
  const models = schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)
  return [...models]
    .filter(([, , body]) => /^\s+tenantId\s/m.test(body))
    .map(([, name]) => name)
}

describe("TENANT_MODELS", () => {
  it("lists exactly the models that have a tenantId", () => {
    expect([...TENANT_MODELS].sort()).toEqual(modelsWithTenantId().sort())
  })
})
