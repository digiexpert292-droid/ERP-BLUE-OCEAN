import "server-only"
import type { Context } from "@/server/context/context"
import {
  AccessError,
  accessLevel,
  canDo,
  requirePermission,
} from "@/server/guards/guards"

/**
 * Staff who may read every student's fees. Students and parents hold "own"
 * access, which passes a plain view check; they get their own fee views
 * (B3b Task 10), never these institute-wide lists.
 */
export async function requireFeesDesk(ctx: Context): Promise<void> {
  await requirePermission(ctx, "fees", "view")
  if ((await accessLevel(ctx, "fees")) === "own")
    throw new AccessError("FORBIDDEN")
}

/** Whether the viewer may read every student's fees (for showing fee columns). */
export async function canReadFees(ctx: Context): Promise<boolean> {
  return (
    (await canDo(ctx, "fees", "view")) &&
    (await accessLevel(ctx, "fees")) !== "own"
  )
}
