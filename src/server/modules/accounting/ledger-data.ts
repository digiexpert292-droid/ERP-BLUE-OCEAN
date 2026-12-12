import "server-only"
import { financialYearFor } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { currentYear, listCostCentres } from "./accounts"
import { ledgerAccounts } from "./books"
import { listEntries } from "./journal"

/** Everything the ledger screens need: accounts, entries, cost centres and the year start. */
export async function ledgerScreenData(ctx: Context) {
  const [accounts, entries, centres, year] = await Promise.all([
    ledgerAccounts(ctx),
    listEntries(ctx),
    listCostCentres(ctx),
    currentYear(ctx),
  ])
  const today = campusToday()
  return {
    accounts,
    entries,
    costCentres: centres.map((c) => ({ code: c.code, name: c.name })),
    yearStart: year?.startsOn ?? financialYearFor(today).startsOn,
    today,
  }
}
