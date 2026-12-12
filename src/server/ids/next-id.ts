import "server-only"
import { formatId } from "@/lib/settings-rules"
import type { TenantTx } from "@/server/db/tenant-scope"

// Printed numbers (student IDs, receipts, invoices…) follow the institute's
// pattern in Settings › ID formats. The counter is taken inside the caller's
// transaction, so a failed save does not use up a number.

export type IdKind =
  | "student"
  | "staff"
  | "receipt"
  | "invoice"
  | "refund"
  | "challan"
  | "jv"
  | "cpv"
  | "crv"
  | "bpv"
  | "brv"
  | "expense"
  | "certificate"
  | "payslip"
  | "ticket"

/** Used until the institute saves its own pattern for a kind. */
const DEFAULTS: Record<IdKind, { pattern: string; padding: number }> = {
  student: { pattern: "{PREFIX}{SEQ}", padding: 4 },
  staff: { pattern: "STF-{SEQ}", padding: 3 },
  receipt: { pattern: "RCP-{YY}-{SEQ}", padding: 5 },
  invoice: { pattern: "INV-{YYYY}-{SEQ}", padding: 4 },
  refund: { pattern: "RFD-{YY}-{SEQ}", padding: 4 },
  challan: { pattern: "CH-{YY}-{SEQ}", padding: 5 },
  jv: { pattern: "{PREFIX}-{YY}-{SEQ}", padding: 5 },
  cpv: { pattern: "{PREFIX}-{YY}-{SEQ}", padding: 5 },
  crv: { pattern: "{PREFIX}-{YY}-{SEQ}", padding: 5 },
  bpv: { pattern: "{PREFIX}-{YY}-{SEQ}", padding: 5 },
  brv: { pattern: "{PREFIX}-{YY}-{SEQ}", padding: 5 },
  expense: { pattern: "EXP-{YY}-{SEQ}", padding: 5 },
  certificate: { pattern: "{PREFIX}CERT-{YY}-{SEQ}", padding: 4 },
  payslip: { pattern: "PS-{YYYY}-{SEQ}", padding: 4 },
  ticket: { pattern: "TCK-{SEQ}", padding: 4 },
}

export async function nextId(
  tx: TenantTx,
  tenantId: string,
  kind: IdKind,
  parts: { prefix: string; campus?: string; year?: number },
): Promise<string> {
  // One atomic statement: concurrent saves each get their own number.
  const row = await tx.idFormat.upsert({
    where: { tenantId_kind: { tenantId, kind } },
    create: { tenantId, kind, ...DEFAULTS[kind], nextSeq: 2 },
    update: { nextSeq: { increment: 1 } },
  })
  return formatId(row.pattern, {
    prefix: parts.prefix,
    year: parts.year ?? new Date().getFullYear(),
    campus: parts.campus ?? "",
    seq: row.nextSeq - 1,
    pad: row.padding,
  })
}

/** The next number for a kind, formatted but not taken (previews only). */
export async function peekId(
  db: Pick<TenantTx, "idFormat">,
  tenantId: string,
  kind: IdKind,
  parts: { prefix: string; campus?: string; year?: number },
): Promise<string> {
  const row = await db.idFormat.findFirst({ where: { tenantId, kind } })
  const fmt = row ?? { ...DEFAULTS[kind], nextSeq: 1 }
  return formatId(fmt.pattern, {
    prefix: parts.prefix,
    year: parts.year ?? new Date().getFullYear(),
    campus: parts.campus ?? "",
    seq: fmt.nextSeq,
    pad: fmt.padding,
  })
}
