import "server-only"
import { spreadReduction } from "@/lib/finance-rules"
import { ActionError } from "@/server/actions/define-action"
import type { TenantTx } from "@/server/db/tenant-scope"

// Taking money off an invoice's instalments: shared by approved discounts,
// waivers and the policy discounts applied at enrolment.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

export const instalmentsOf = (tx: TenantTx, invoiceId: string) =>
  tx.instalment.findMany({
    where: { invoiceId },
    orderBy: { seq: "asc" },
    select: {
      id: true,
      seq: true,
      label: true,
      dueOn: true,
      amount: true,
      paid: true,
      lateFee: true,
      status: true,
    },
  })

/** Takes `amount` off an invoice: charged late fees first, then the unpaid fee. */
export async function reduceInvoice(
  tx: TenantTx,
  invoiceId: string,
  amount: number,
  lateFeesFirst: boolean,
) {
  const rows = await instalmentsOf(tx, invoiceId)
  let left = amount
  if (lateFeesFirst)
    for (const i of rows) {
      const take = Math.min(left, num(i.lateFee))
      if (take <= 0) continue
      await tx.instalment.update({
        where: { id: i.id },
        data: { lateFee: { decrement: take } },
      })
      left -= take
    }
  if (left <= 0) return
  const changes = (() => {
    try {
      return spreadReduction(
        rows.map((i) => ({
          seq: i.seq,
          label: i.label,
          dueOn: iso(i.dueOn),
          amount: num(i.amount),
          paid: num(i.paid),
          lateFee: num(i.lateFee),
          waived: i.status === "WAIVED",
        })),
        left,
      )
    } catch (e) {
      throw new ActionError(
        e instanceof Error ? e.message : "The reduction is too large.",
      )
    }
  })()
  for (const c of changes) {
    const row = rows.find((i) => i.seq === c.seq)!
    await tx.instalment.update({
      where: { id: row.id },
      data: { amount: c.amount },
    })
  }
}
