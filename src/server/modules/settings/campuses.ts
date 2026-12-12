import "server-only"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import type { Campus } from "@/lib/tenancy"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"

// Settings › Campuses. Blue Ocean runs as one campus; the owner (Super Admin)
// can add another branch of the same institute here, or rename one. Campuses
// are not deleted: records keep their campus.

export const OWNER_ONLY = "Only the owner (Super Admin) can change campuses."

const isOwner = (ctx: Context) => ctx.viewer?.role === "super_admin"

export const campusSchema = z.object({
  name: z.string().trim().min(2, "Enter the campus name.").max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Use 2–10 letters or digits, e.g. LHR."),
  city: z.string().trim().min(2, "Enter the city.").max(60),
})

export const campusUpdateSchema = campusSchema.extend({
  id: z.string().min(1).max(30),
})

export type CampusInput = z.infer<typeof campusSchema>

const toView = (row: {
  id: string
  tenantId: string
  name: string
  code: string
  city: string
}): Campus => ({
  id: row.id,
  tenantId: row.tenantId,
  name: row.name,
  code: row.code,
  city: row.city,
})

export async function listCampuses(ctx: Context): Promise<Campus[]> {
  await requirePermission(ctx, "settings", "view")
  const rows = await ctx.db.campus.findMany({ orderBy: { name: "asc" } })
  return rows.map(toView)
}

async function assertCodeFree(tx: TenantTx, code: string, exceptId?: string) {
  const clash = await tx.campus.findFirst({
    where: { code, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    select: { id: true },
  })
  if (clash)
    throw new ActionError("This code is already used by another campus.", {
      code: ["This code is already used by another campus."],
    })
}

export function createCampusFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<Campus>> {
  return runAction(
    ctx,
    {
      input: campusSchema,
      module: "core",
      permission: { module: "settings", level: "full" },
      audit: (input, campus) => ({
        action: "create",
        module: "settings",
        recordType: "campus",
        recordId: campus.id,
        summary: `Campus added: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      if (!isOwner(ctx)) throw new ActionError(OWNER_ONLY)
      await assertCodeFree(tx, input.code)
      const row = await tx.campus.create({
        data: {
          id: `c-${randomUUID().replaceAll("-", "").slice(0, 24)}`,
          tenantId: ctx.tenantId,
          ...input,
        },
      })
      return toView(row)
    },
    raw,
  )
}

export function updateCampusFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<Campus>> {
  return runAction(
    ctx,
    {
      input: campusUpdateSchema,
      module: "core",
      permission: { module: "settings", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "settings",
        recordType: "campus",
        recordId: input.id,
        summary: `Campus updated: ${input.name}`,
        changes: input,
      }),
    },
    async ({ tx }, { id, ...input }) => {
      if (!isOwner(ctx)) throw new ActionError(OWNER_ONLY)
      const found = await tx.campus.findFirst({
        where: { id },
        select: { id: true },
      })
      if (!found) throw new ActionError("This campus no longer exists.")
      await assertCodeFree(tx, input.code, id)
      return toView(await tx.campus.update({ where: { id }, data: input }))
    },
    raw,
  )
}
