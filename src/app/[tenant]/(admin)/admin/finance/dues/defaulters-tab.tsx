// Defaulters tab of the Dues page.
import { Defaulters } from "@/components/finance/defaulters"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { defaulterRule, listDues } from "@/server/modules/fees/dues"

export async function DefaultersTab() {
  const ctx = await getContext()
  const [dues, rule] = await Promise.all([
    listDues(ctx, { status: "Overdue" }),
    defaulterRule(ctx),
  ])
  return <Defaulters dues={dues} today={campusToday()} initialRule={rule} />
}
