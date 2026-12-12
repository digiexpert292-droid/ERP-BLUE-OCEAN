import "server-only"
import type { Prisma } from "@/generated/prisma/client"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"

// One row in the audit log for every change a person makes. Written inside
// the same transaction as the change, so both are saved or neither is.

export type AuditEntry = {
  action: "create" | "update" | "delete" | "approve"
  /** Permission row the change belongs to, e.g. "students". */
  module: string
  recordType: string
  recordId: string
  /** One plain sentence shown on the audit log screen. */
  summary: string
  /** Before/after values, when useful. */
  changes?: Prisma.InputJsonValue
}

export async function writeAudit(
  tx: TenantTx,
  ctx: Context,
  entry: AuditEntry,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      tenantId: ctx.tenantId,
      userId: ctx.viewer?.membershipId ?? null,
      action: entry.action,
      module: entry.module,
      recordType: entry.recordType,
      recordId: entry.recordId,
      summary: entry.summary,
      changes: entry.changes,
    },
  })
}
