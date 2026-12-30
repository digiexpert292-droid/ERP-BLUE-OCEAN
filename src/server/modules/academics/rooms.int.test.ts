import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { createRoomFor, deleteRoomFor, listRooms, updateRoomFor } from "./rooms"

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

  it("saves an online room's meeting link, keeps it on edit and drops it for a classroom", async () => {
    const online = { ...room, name: "Zoom 1", type: "Online" }
    const link = "https://zoom.us/j/123"
    expect(
      await createRoomFor(admin, { ...online, joinUrl: "javascript:alert(1)" }),
    ).toMatchObject({ ok: false })
    const res = await createRoomFor(admin, { ...online, joinUrl: link })
    if (!res.ok) throw new Error(res.error)
    const id = res.data.id
    await updateRoomFor(admin, { ...online, id, capacity: 50 })
    expect(await listRooms(admin)).toMatchObject([
      { joinUrl: link, capacity: 50 },
    ])
    await updateRoomFor(admin, { ...room, id, joinUrl: link })
    expect(await listRooms(admin)).toMatchObject([{ joinUrl: "" }])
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

  it("edits a room and deletes an unused one", async () => {
    const res = await createRoomFor(admin, room)
    if (!res.ok) throw new Error(res.error)
    const id = res.data.id

    const edited = await updateRoomFor(admin, {
      ...room,
      id,
      name: "Lab 1",
      capacity: 24,
    })
    expect(edited).toMatchObject({ ok: true, data: { name: "Lab 1" } })
    expect(await listRooms(admin)).toMatchObject([
      { name: "Lab 1", capacity: 24 },
    ])

    expect(await deleteRoomFor(admin, { id })).toEqual({
      ok: true,
      data: { id, name: "Lab 1" },
    })
    expect(await listRooms(admin)).toEqual([])
  })
})
