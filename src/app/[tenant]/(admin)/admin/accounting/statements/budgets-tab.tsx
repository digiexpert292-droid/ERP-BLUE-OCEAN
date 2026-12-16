// Budgets tab of the Statements page.
import { Budgets } from "@/components/accounting/budgets"
import { NoChart } from "@/components/accounting/no-chart"
import { completeMonths } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listCostCentres } from "@/server/modules/accounting/accounts"
import { listBudgets } from "@/server/modules/accounting/budgets"

export async function BudgetsTab() {
  const ctx = await getContext()
  const today = campusToday()
  const [data, centres, canEdit] = await Promise.all([
    listBudgets(ctx),
    listCostCentres(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  if (!data || !data.lines.length) return <NoChart />
  const upTo = data.year.endsOn < today ? data.year.endsOn : today
  return (
    <Budgets
      key={data.year.id}
      initial={data.lines}
      yearId={data.year.id}
      yearName={data.year.name}
      monthsGone={completeMonths(data.year.startsOn, upTo)}
      canEdit={canEdit && !data.year.closed}
      centres={centres.map((c) => ({ code: c.code, name: c.name }))}
    />
  )
}
