import "server-only"
import { z } from "zod"
import type { ModuleId } from "@/lib/modules"
import type { ModuleKey } from "@/lib/rbac"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo, isAdmin } from "@/server/guards/guards"
import { runAction, type ActionResult } from "./define-action"

// Deletes only an admin may make. Other roles can hold "full" on the same
// permission row (HR on staff, front desk on students), so the role is
// checked as well. Every delete is written to the audit log.

type Opts = {
  /** The module that must be switched on. */
  module: ModuleId
  /** The permission row the record belongs to. */
  permission: ModuleKey
  recordType: string
  /** Starts the audit sentence, e.g. "Job post". */
  what: string
}

/** Builds a delete; `remove` refuses with an ActionError or returns the record's name. */
export function adminDelete(
  opts: Opts,
  remove: (ctx: Context & { tx: TenantTx }, id: string) => Promise<string>,
) {
  return (ctx: Context, raw: unknown): Promise<ActionResult<{ id: string }>> =>
    runAction(
      ctx,
      {
        input: z.object({ id: z.string().min(1) }),
        module: opts.module,
        permission: { module: opts.permission, level: "full" },
        audit: (input, r: { id: string; name: string }) => ({
          action: "delete",
          module: opts.permission,
          recordType: opts.recordType,
          recordId: input.id,
          summary: `${opts.what} deleted: ${r.name}`,
        }),
      },
      async (c, input) => {
        if (!isAdmin(ctx)) throw new AccessError("FORBIDDEN")
        return { id: input.id, name: await remove(c, input.id) }
      },
      raw,
    )
}

/** Whether to show the viewer a delete button for this kind of record. */
export async function canAdminDelete(
  ctx: Context,
  permission: ModuleKey,
): Promise<boolean> {
  return isAdmin(ctx) && (await canDo(ctx, permission, "full"))
}
