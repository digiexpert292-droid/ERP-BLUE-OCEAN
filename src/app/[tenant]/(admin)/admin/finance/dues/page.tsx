import type { Metadata } from "next"
import { Suspense } from "react"
import { PageTabs } from "@/components/shared/page-tabs"
import { DefaultersTab } from "./defaulters-tab"
import Link from "next/link"
import { AlertTriangle, CalendarClock, Gavel, WalletCards } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { DuesManager } from "@/components/finance/dues-manager"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { addDays, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listDues, type DueRow } from "@/server/modules/fees/dues"

export const metadata: Metadata = { title: "Dues & defaulters" }

const pkr = (
  list: DueRow[],
  pick: (d: DueRow) => number = (d) => d.outstanding,
) => list.reduce((n, d) => n + toPkr(pick(d), d.currency), 0)

async function Dues() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, canCharge] = await Promise.all([
    listDues(ctx),
    canDo(ctx, "fees", "full"),
  ])
  const overdue = rows.filter((d) => d.status === "Overdue")
  const soon = rows.filter(
    (d) => d.status !== "Overdue" && d.due <= addDays(today, 30),
  )
  const lateFees = pkr(rows, (d) => d.lateFee)
  const toCharge = rows.filter((d) => d.lateFeeDue > 0).length

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overdue"
          value={formatMoney(pkr(overdue))}
          icon={AlertTriangle}
          tone="danger"
          hint={`${overdue.length} instalment${overdue.length === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Due in 30 days"
          value={formatMoney(pkr(soon))}
          icon={CalendarClock}
          tone="warning"
          hint={`${soon.length} instalment${soon.length === 1 ? "" : "s"}`}
        />
        <StatCard
          label="All outstanding"
          value={formatMoney(pkr(rows))}
          icon={WalletCards}
          tone="ocean"
          hint="on open instalments"
        />
        <StatCard
          label="Late fees charged"
          value={formatMoney(lateFees)}
          icon={Gavel}
          hint={toCharge ? `${toCharge} more to charge` : "on open instalments"}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <DuesManager rows={rows} today={today} canCharge={canCharge} />
        <Card className="h-fit">
          <CardContent className="grid gap-4 text-sm">
            <SectionTitle
              title="Reminder & late-fee rules"
              description="Reminders go out by themselves each day, to people with a portal login. Late fees are added only when you press the button on the list."
            />
            <ul className="grid gap-3">
              <li>
                <p className="font-medium">3 days before due</p>
                <p className="text-muted-foreground">
                  “Fee due” reminder to the student, and to a guardian with
                  parent portal access.
                </p>
              </li>
              <li>
                <p className="font-medium">On the due date</p>
                <p className="text-muted-foreground">
                  Second reminder to the same people.
                </p>
              </li>
              <li>
                <p className="font-medium">Every 7 days while overdue</p>
                <p className="text-muted-foreground">
                  “Fee overdue” reminder, if that rule is switched on.
                </p>
              </li>
              <li>
                <p className="font-medium">After the grace days</p>
                <p className="text-muted-foreground">
                  “Charge late fees” adds the plan&apos;s late fee, once per
                  instalment; amount and grace days are set per fee plan.
                </p>
              </li>
            </ul>
            <p className="text-xs text-muted-foreground">
              Switch reminders on or off in{" "}
              <Link
                href="/admin/notifications"
                className="text-ocean-600 hover:underline dark:text-wave-400"
              >
                notification rules
              </Link>{" "}
              and late fees in{" "}
              <Link
                href="/admin/finance/fee-plans"
                className="text-ocean-600 hover:underline dark:text-wave-400"
              >
                fee plans
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function DuesPage() {
  return (
    <>
      <PageHeader
        title="Dues & defaulters"
        description="Unpaid instalments by urgency, late fees, and the students behind on fees."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <PageTabs
          tabs={[
            { value: "dues", label: "Dues", content: <Dues /> },
            {
              value: "defaulters",
              label: "Defaulters",
              content: <DefaultersTab />,
            },
          ]}
        />
      </Suspense>
    </>
  )
}
