import type { Metadata } from "next"
import { Suspense } from "react"
import { Lock } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { DayClose } from "@/components/finance/day-close"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { dayCloseSummary, listDayCloses } from "@/server/modules/fees/day-close"

export const metadata: Metadata = { title: "Day close" }

const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>
}) {
  const ctx = await getContext()
  const today = campusToday()
  if (!(await canDo(ctx, "fees", "full")))
    return (
      <EmptyState
        icon={Lock}
        title="Day close is for staff who take payments"
        description="Ask an admin for full fee access if you collect fees at the counter."
      />
    )
  const asked = (await searchParams).date
  const date = isDay(asked) && asked <= today ? asked : today
  const [summary, closes] = await Promise.all([
    dayCloseSummary(ctx, date),
    listDayCloses(ctx),
  ])
  return (
    <DayClose
      summary={summary}
      closes={closes}
      cashier={ctx.viewer?.name ?? ""}
      today={today}
    />
  )
}

export default function DayClosePage({
  searchParams,
}: PageProps<"/[tenant]/admin/finance/day-close">) {
  return (
    <>
      <PageHeader
        title="Day close"
        description="Count the cash you took at the end of the day. A difference needs a note before the day can be closed."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  )
}
