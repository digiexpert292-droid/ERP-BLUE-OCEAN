import "server-only"
import { z } from "zod"
import { runAction, type ActionResult } from "@/server/actions/define-action"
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
