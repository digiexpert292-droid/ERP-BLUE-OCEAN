import { describe, expect, it } from "vitest"
import { idleState, parseStamp, secondsLeft } from "./idle-rules"

const idle = 15 * 60_000
const warn = 60_000

describe("idle sign-out clock", () => {
  it("stays active until the idle time passes", () => {
    expect(idleState(0, idle - 1, idle, warn)).toBe("active")
    expect(idleState(0, idle, idle, warn)).toBe("warning")
    expect(idleState(0, idle + warn, idle, warn)).toBe("expired")
  })

  it("counts real time, so a sleeping laptop expires at once", () => {
    expect(idleState(0, 3 * 60 * 60_000, idle, warn)).toBe("expired")
  })

  it("activity in another tab moves the shared stamp and hides the warning", () => {
    const now = idle + 30_000
    expect(idleState(0, now, idle, warn)).toBe("warning")
    expect(idleState(now - 1000, now, idle, warn)).toBe("active")
  })

  it("counts the warning down in whole seconds", () => {
    expect(secondsLeft(0, idle, idle, warn)).toBe(60)
    expect(secondsLeft(0, idle + 59_500, idle, warn)).toBe(1)
    expect(secondsLeft(0, idle + warn + 5000, idle, warn)).toBe(0)
  })

  it("ignores junk stamps", () => {
    expect(parseStamp(null)).toBeNull()
    expect(parseStamp("abc")).toBeNull()
    expect(parseStamp("0")).toBeNull()
    expect(parseStamp("1700000000000")).toBe(1_700_000_000_000)
  })
})
