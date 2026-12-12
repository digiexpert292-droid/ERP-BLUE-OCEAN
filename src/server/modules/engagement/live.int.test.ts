import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { myRecordings } from "./live"

describe("recordings", () => {
  let world: LmsWorld
  beforeEach(async () => {
    world = await lmsWorld()
  })

  const session = (
    batchId: string,
    topic: string,
    extra: { recordingUrl?: string; status?: "CANCELLED" } = {},
  ) =>
    prisma.classSession.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId,
        topic,
        startsAt: new Date("2026-01-10T09:00:00Z"),
        endsAt: new Date("2026-01-10T10:05:00Z"),
        ...extra,
      },
    })

  it("lists only recorded, held sessions of the student's own batches", async () => {
    const s = await signInStudent(world, 1)
    await session(world.batchId, "Loops", {
      recordingUrl: "https://video.example.com/1",
    })
    await session(world.batchId, "No recording")
    await session(world.batchId, "Cancelled", {
      recordingUrl: "https://video.example.com/2",
      status: "CANCELLED",
    })
    await session(world.otherBatchId, "Other batch", {
      recordingUrl: "https://video.example.com/3",
    })
    const rows = await myRecordings(s.ctx)
    expect(rows).toEqual([
      expect.objectContaining({
        title: "Loops",
        duration: "1 h 05 min",
        url: "https://video.example.com/1",
      }),
    ])
    expect(await myRecordings(world.admin)).toHaveLength(2)
  })
})
