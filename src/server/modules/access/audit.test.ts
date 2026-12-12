import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/server/db/prisma", () => ({ prisma: {} }))

const { deviceOf, ipLabel } = await import("./audit")

describe("login history labels", () => {
  it("names the browser and system", () => {
    expect(
      deviceOf(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
      ),
    ).toBe("Chrome on Windows")
    expect(deviceOf(null)).toBe("Unknown")
  })

  it("shows local sign-ins as this computer", () => {
    expect(ipLabel("0000:0000:0000:0000:0000:0000:0000:0000")).toBe(
      "This computer",
    )
    expect(ipLabel("::1")).toBe("This computer")
    expect(ipLabel("39.45.1.2")).toBe("39.45.1.2")
    expect(ipLabel(null)).toBe("—")
  })
})
