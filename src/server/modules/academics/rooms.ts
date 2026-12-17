import "server-only"
import { z } from "zod"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

// Rooms: classrooms on campus and online rooms. Used by batches and the
// timetable clash check. Permission row: "courses" (Courses & batches).

export type RoomType = "Physical" | "Online"

export type RoomView = {
  id: string
  name: string
  type: RoomType
  capacity: number
  location: string
  features: string[]
  /** Codes of the batches that use this room. */
  batches: string[]
}

const toType = { PHYSICAL: "Physical", ONLINE: "Online" } as const
const fromType = { Physical: "PHYSICAL", Online: "ONLINE" } as const

export async function listRooms(ctx: Context): Promise<RoomView[]> {
  await requirePermission(ctx, "courses", "view")
  const rows = await ctx.db.room.findMany({
    orderBy: { name: "asc" },
    include: { batches: { select: { code: true }, orderBy: { code: "asc" } } },
  })
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: toType[r.type],
    capacity: r.capacity,
    location: r.location,
    features: (r.features as string[] | null) ?? [],
    batches: r.batches.map((b) => b.code),
  }))
}

export const roomSchema = z.object({
  name: z.string().trim().min(2, "Enter the room name.").max(80),
  type: z.enum(["Physical", "Online"]),
  capacity: z.coerce
    .number()
    .int()
    .min(1, "Capacity must be at least 1.")
    .max(1000),
  location: z.string().trim().min(1, "Enter the location.").max(120),
})

export function createRoomFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<RoomView>> {
  return runAction(
    ctx,
    {
      input: roomSchema,
      module: "core",
      permission: { module: "courses", level: "full" },
      audit: (input, room) => ({
        action: "create",
        module: "courses",
        recordType: "room",
        recordId: room.id,
        summary: `Room added: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const row = await tx.room.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          type: fromType[input.type],
          capacity: input.capacity,
          location: input.location,
          features: [],
        },
      })
      return { ...input, id: row.id, features: [], batches: [] }
    },
    raw,
  )
}

const editSchema = roomSchema.extend({ id: z.string().min(1) })

/** Edits a room's name, type, capacity and location. */
export function updateRoomFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<RoomView>> {
  return runAction(
    ctx,
    {
      input: editSchema,
      module: "core",
      permission: { module: "courses", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "courses",
        recordType: "room",
        recordId: input.id,
        summary: `Room edited: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const found = await tx.room.findFirst({
        where: { id: input.id },
        include: {
          batches: { select: { code: true }, orderBy: { code: "asc" } },
        },
      })
      if (!found) throw new ActionError("This room no longer exists.")
      await tx.room.update({
        where: { id: found.id },
        data: {
          name: input.name,
          type: fromType[input.type],
          capacity: input.capacity,
          location: input.location,
        },
      })
      return {
        ...input,
        features: (found.features as string[] | null) ?? [],
        batches: found.batches.map((b) => b.code),
      }
    },
    raw,
  )
}

/** Deletes a room no batch, timetable slot or class has used. */
export function deleteRoomFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      module: "core",
      permission: { module: "courses", level: "full" },
      audit: (input, r: { id: string; name: string }) => ({
        action: "delete",
        module: "courses",
        recordType: "room",
        recordId: input.id,
        summary: `Room deleted: ${r.name}`,
      }),
    },
    async ({ tx }, input) => {
      const found = await tx.room.findFirst({
        where: { id: input.id },
        select: {
          id: true,
          name: true,
          _count: { select: { batches: true, slots: true, sessions: true } },
        },
      })
      if (!found) throw new ActionError("This room no longer exists.")
      const used = found._count
      if (used.batches || used.slots || used.sessions)
        throw new ActionError(
          "Batches or classes use this room, so it can't be deleted. Move them to another room first.",
        )
      await tx.room.delete({ where: { id: found.id } })
      return { id: found.id, name: found.name }
    },
    raw,
  )
}
