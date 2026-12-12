import "server-only"
import { z } from "zod"
import type { ModuleId } from "@/lib/modules"
import {
  ActionError,
  type ActionHandler,
  type ActionResult,
} from "@/server/actions/define-action"
import { writeAudit, type AuditEntry } from "@/server/audit/audit"
import type { Context } from "@/server/context/context"
import {
  AccessError,
  requireModule,
  requireViewer,
} from "@/server/guards/guards"

// Self service (check in and out, own leave): any signed-in staff member or
// trainer, with no permission row. The same steps as `runAction` otherwise:
// check input → signed in → module on → handler + audit in one transaction.

export async function runSelfAction<S extends z.ZodType, T>(
  ctx: Context,
  opts: {
    input: S
    module: ModuleId
    audit?: (input: z.infer<S>, data: T) => AuditEntry
  },
  handler: ActionHandler<S, T>,
  raw: unknown,
): Promise<ActionResult<T>> {
  const parsed = opts.input.safeParse(raw)
  if (!parsed.success)
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<
        string,
        string[]
      >,
    }
  const input = parsed.data as z.infer<S>
  try {
    requireViewer(ctx)
    requireModule(ctx, opts.module)
    const data = await ctx.db.$transaction(async (tx) => {
      const result = await handler({ ...ctx, tx }, input)
      if (opts.audit) await writeAudit(tx, ctx, opts.audit(input, result))
      return result
    })
    return { ok: true, data }
  } catch (error) {
    if (error instanceof AccessError) return { ok: false, error: error.message }
    if (error instanceof ActionError) return { ok: false, error: error.message }
    console.error("[action]", error)
    return { ok: false, error: "Something went wrong. Please try again." }
  }
}
