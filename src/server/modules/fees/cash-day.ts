import "server-only"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { ActionError } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"

// Cash moves only on days its cashier has not closed yet, so a signed-off
// cash count never changes afterwards. Once today is closed, cash goes on
// tomorrow's date (the only future date a payment or refund may have).

const hasClosed = async (
  db: TenantDb | TenantTx,
  cashierId: string,
  date: string,
) =>
  (await db.dayClose.count({ where: { cashierId, date: new Date(date) } })) > 0

/** The date cash handled now goes on: today, or tomorrow once today is closed. */
export async function cashDate(
  db: TenantDb | TenantTx,
  cashierId: string,
): Promise<string> {
  const today = campusToday()
  return (await hasClosed(db, cashierId, today)) ? addDays(today, 1) : today
}

/** Refuses a `paidOn` in the future, or cash on a day the viewer has closed. */
export async function checkMoneyDate(
  tx: TenantTx,
  ctx: Context,
  input: { paidOn: string; method: string },
  futureMessage: string,
): Promise<void> {
  const refuse = (message: string) => {
    throw new ActionError(message, { paidOn: [message] })
  }
  const today = campusToday()
  const cash = input.method === "Cash"
  if (input.paidOn <= today && !cash) return
  const me = ctx.viewer!.membershipId
  if (input.paidOn > today) {
    if (cash && input.paidOn === (await cashDate(tx, me))) return
    refuse(futureMessage)
  }
  if (await hasClosed(tx, me, input.paidOn))
    refuse(
      `You already closed ${formatDate(input.paidOn)}. Use ${formatDate(await cashDate(tx, me))} for this cash.`,
    )
}
