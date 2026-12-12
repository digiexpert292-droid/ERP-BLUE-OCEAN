import { describe, expect, it } from "vitest"
import { productionEnvProblems } from "./env-rules"

const good = {
  DATABASE_URL: "postgresql://u:p@host/db",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "https://campus.studyblueocean.com",
}

const r2 = {
  R2_ACCOUNT_ID: "a",
  R2_ACCESS_KEY_ID: "b",
  R2_SECRET_ACCESS_KEY: "c",
  R2_BUCKET: "d",
}

describe("productionEnvProblems", () => {
  it("passes a complete setup", () => {
    expect(productionEnvProblems(good)).toEqual([])
    expect(productionEnvProblems({ ...good, ...r2, VERCEL: "1" })).toEqual([])
  })

  it("names each missing or weak setting", () => {
    expect(productionEnvProblems({})).toEqual([
      "DATABASE_URL is not set.",
      "BETTER_AUTH_SECRET must be at least 32 characters.",
      "BETTER_AUTH_URL is not set.",
    ])
    expect(
      productionEnvProblems({ ...good, BETTER_AUTH_SECRET: "short" }),
    ).toEqual(["BETTER_AUTH_SECRET must be at least 32 characters."])
  })

  it("wants https for the live address, but allows this machine", () => {
    expect(
      productionEnvProblems({ ...good, BETTER_AUTH_URL: "http://x.com" }),
    ).toEqual(["BETTER_AUTH_URL must start with https:// in production."])
    expect(
      productionEnvProblems({
        ...good,
        BETTER_AUTH_URL: "http://localhost.evil.com",
      }),
    ).toHaveLength(1)
    expect(
      productionEnvProblems({
        ...good,
        BETTER_AUTH_URL: "http://localhost:3200",
      }),
    ).toEqual([])
  })

  it("needs all four R2 keys on Vercel only", () => {
    expect(productionEnvProblems(good)).toEqual([])
    expect(
      productionEnvProblems({ ...good, VERCEL: "1", R2_BUCKET: "d" }),
    ).toEqual([
      "File storage needs R2 on Vercel; missing: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.",
    ])
  })
})
