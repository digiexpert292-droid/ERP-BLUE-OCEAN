"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Clock, Gavel, Info } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { formatMoney } from "@/lib/format"
import { addDays, formatDate } from "@/lib/time"
import { chargeLateFees } from "@/server/modules/fees/actions"
import type { DueRow } from "@/server/modules/fees/dues"

type View = "overdue" | "soon" | "all"

const inView = (r: DueRow, v: View, soonLimit: string) =>
  v === "overdue"
    ? r.status === "Overdue"
    : v === "soon"
      ? r.status !== "Overdue" && r.due <= soonLimit
      : true

/** Open instalments by urgency, with the audited "Charge late fees" action. */
export function DuesManager({
  rows,
  today,
  canCharge,
}: {
  rows: DueRow[]
  /** Campus date. */
  today: string
  /** Full fee access: may charge late fees. */
  canCharge: boolean
}) {
  const router = useRouter()
  const [view, setView] = useState<View>("overdue")
  const [layout, setLayout] = useState<RecordView>("list")
  const [charging, startCharging] = useTransition()
  const soonLimit = addDays(today, 30)
  const shown = rows.filter((r) => inView(r, view, soonLimit))
  const pending = rows.filter((r) => r.lateFeeDue > 0)
  const count = (v: View) => rows.filter((r) => inView(r, v, soonLimit)).length

  const charge = () =>
    startCharging(async () => {
      const result = await chargeLateFees()
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(
        result.data.charged
          ? `Late fees charged on ${result.data.charged} instalment${result.data.charged === 1 ? "" : "s"}`
          : "No late fees to charge today",
      )
      router.refresh()
    })

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList>
            <TabsTrigger value="overdue">
              Overdue ({count("overdue")})
            </TabsTrigger>
            <TabsTrigger value="soon">
              Due in 30 days ({count("soon")})
            </TabsTrigger>
            <TabsTrigger value="all">All open ({count("all")})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex gap-2">
          <ViewToggle view={layout} onChange={setLayout} />
          {canCharge && (
            <Button
              size="sm"
              disabled={!pending.length || charging}
              onClick={charge}
            >
              <Gavel /> Charge late fees
              {pending.length > 0 && ` (${pending.length})`}
            </Button>
          )}
        </div>
      </div>
      <p className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
        <Info className="size-3.5 shrink-0" />
        Fee reminders by email, SMS and WhatsApp start once messaging is set up.
      </p>
      {shown.length ? (
        <RecordsView
          view={layout}
          className={layout === "list" ? "rounded-none border-0" : "p-4"}
          items={shown}
          rowKey={(r) => r.key}
          titleLabel="Student"
          title={(r) => (
            <PersonCell
              name={r.student}
              sub={`${r.studentNo} · ${r.batch}`}
              href={`/admin/students/${r.studentId}`}
            />
          )}
          fields={[
            {
              label: "Instalment",
              cell: (r) => (
                <>
                  <p>{r.label}</p>
                  <Link
                    href={`/admin/finance/invoices/${r.invoiceId}`}
                    className="font-mono text-xs text-muted-foreground hover:text-ocean-500 dark:hover:text-wave-400"
                  >
                    {r.invoiceNumber}
                  </Link>
                </>
              ),
            },
            {
              label: "Due",
              cell: (r) => (
                <div className="whitespace-nowrap">
                  <p>{formatDate(r.due)}</p>
                  {r.daysOverdue > 0 && (
                    <p className="text-xs text-destructive">
                      {r.daysOverdue} days late
                    </p>
                  )}
                </div>
              ),
            },
            {
              label: "Outstanding",
              numeric: true,
              cell: (r) => (
                <>
                  <p className="font-medium">
                    {formatMoney(r.outstanding, r.currency)}
                  </p>
                  {r.lateFee > 0 && (
                    <p className="text-xs text-destructive">
                      incl. {formatMoney(r.lateFee, r.currency)} late fee
                    </p>
                  )}
                  {r.lateFeeDue > 0 && (
                    <p className="text-xs text-warning">
                      +{formatMoney(r.lateFeeDue, r.currency)} late fee to
                      charge
                    </p>
                  )}
                </>
              ),
            },
            {
              label: "Last reminder",
              cell: (r) =>
                r.remindedOn ? (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted-foreground">
                    <Clock className="size-3.5" />
                    {formatDate(r.remindedOn)}
                  </span>
                ) : (
                  "—"
                ),
            },
            { label: "Status", cell: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      ) : (
        <div className="p-4">
          <EmptyState
            title={view === "overdue" ? "Nothing overdue" : "Nothing due"}
            description="Every instalment in this view is paid."
          />
        </div>
      )}
    </Card>
  )
}
