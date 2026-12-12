import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { createRoomFor, listRooms } from "./rooms"

const room = {
  name: "Room 5",
  type: "Physical",
  capacity: 30,
  location: "First floor",
}

describe("rooms", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("starts empty, then lists a saved room with an audit row", async () => {
    expect(await listRooms(admin)).toEqual([])

    const res = await createRoomFor(admin, room)

    expect(res.ok).toBe(true)
    expect(await listRooms(admin)).toEqual([
      expect.objectContaining({ ...room, features: [], batches: [] }),
    ])
    const audit = await prisma.auditLog.findFirstOrThrow()
    expect(audit).toMatchObject({
      tenantId: INSTITUTE_ID,
      recordType: "room",
      summary: "Room added: Room 5",
    })
  })

  it("refuses a trainer", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await createRoomFor(trainer, room)).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(await prisma.room.count()).toBe(0)
  })

  it("checks the fields", async () => {
    const res = await createRoomFor(admin, { ...room, name: "", capacity: 0 })
    expect(res.ok).toBe(false)
    if (res.ok) return
    expect(Object.keys(res.fieldErrors ?? {}).sort()).toEqual([
      "capacity",
      "name",
    ])
  })
})
