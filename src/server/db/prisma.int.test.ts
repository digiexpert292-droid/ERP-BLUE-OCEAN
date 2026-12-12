import { describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"

describe("prisma", () => {
  it("connects to the test database", async () => {
    expect(await prisma.$queryRaw`select 1 as ok`).toEqual([{ ok: 1 }])
  })
})
