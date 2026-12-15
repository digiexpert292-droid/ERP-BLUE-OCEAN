import "server-only"
import { z } from "zod"
import type { ModuleId } from "@/lib/modules"
import type { ModuleKey } from "@/lib/rbac"
import { runInAction } from "@/server/actions/action-scope"
import { writeAudit, type AuditEntry } from "@/server/audit/audit"
import { getContext, type Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import {
  AccessError,
  requireModule,
  requirePermission,
  requireViewer,
} from "@/server/guards/guards"

// The one path every save takes:
// check input → signed in → module on → permission → handler + audit in one
// transaction. The caller always gets a plain result, never a thrown error.

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

export type ActionOptions<S extends z.ZodType, T> = {
  input: S
  module: ModuleId
  permission: { module: ModuleKey; level: "view" | "full" }
  audit?: (input: z.infer<S>, data: T) => AuditEntry
}

export type ActionHandler<S extends z.ZodType, T> = (
  ctx: Context & { tx: TenantTx },
  input: z.infer<S>,
) => Promise<T>

/**
 * A refusal the person can fix (e.g. "This code is already used."). Throw it
 * from a handler: the transaction rolls back and the message is shown as is.
 */
export class ActionError extends Error {
  constructor(
    message: string,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message)
    this.name = "ActionError"
  }
}

const INVALID_INPUT = "Please check the highlighted fields."
const UNEXPECTED = "Something went wrong. Please try again."

/** Runs an action against a given context (used directly by tests). */
export async function runAction<S extends z.ZodType, T>(
  ctx: Context,
  opts: ActionOptions<S, T>,
  handler: ActionHandler<S, T>,
  raw: unknown,
): Promise<ActionResult<T>> {
  const parsed = opts.input.safeParse(raw)
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error)
    return {
      ok: false,
      error: INVALID_INPUT,
      fieldErrors: fieldErrors as Record<string, string[]>,
    }
  }
  const input = parsed.data as z.infer<S>

  try {
    const data = await runInAction(async () => {
      requireViewer(ctx)
      requireModule(ctx, opts.module)
      await requirePermission(
        ctx,
        opts.permission.module,
        opts.permission.level,
      )
      return ctx.db.$transaction(async (tx) => {
        const result = await handler({ ...ctx, tx }, input)
        if (opts.audit) await writeAudit(tx, ctx, opts.audit(input, result))
        return result
      })
    })
    return { ok: true, data }
  } catch (error) {
    if (error instanceof AccessError) return { ok: false, error: error.message }
    if (error instanceof ActionError)
      return error.fieldErrors
        ? { ok: false, error: error.message, fieldErrors: error.fieldErrors }
        : { ok: false, error: error.message }
    // Error reporting (Sentry) is wired in B6; until then the server log.
    console.error("[action]", error)
    return { ok: false, error: UNEXPECTED }
  }
}

/** A server action: the returned function reads the request's context. */
export function defineAction<S extends z.ZodType, T>(
  opts: ActionOptions<S, T>,
  handler: ActionHandler<S, T>,
): (raw: unknown) => Promise<ActionResult<T>> {
  return async (raw) => runAction(await getContext(), opts, handler, raw)
}
