"use client"

import { useState } from "react"
import Link from "next/link"
import { BellRing, Clock } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type { DueRow } from "@/lib/mock/finance"
import { formatMoney } from "@/lib/format"
import { TODAY, addDays, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export type DueView = DueRow & { student: string; phone: string; batch: string }

type View = "overdue" | "soon" | "all"

export function DuesManager({ rows }: { rows: DueView[] }) {
  const [view, setView] = useState<View>("overdue")
  const [selected, setSelected] = useState<string[]>([])
  const [reminded, setReminded] = useState<Record<string, string>>({})

  const soonLimit = addDays(TODAY, 30)
  const shown = rows.filter((r) =>
    view === "overdue"
      ? r.status === "Overdue"
      : view === "soon"
        ? r.status !== "Overdue" && r.due <= soonLimit
        : true,
  )
  const allPicked =
    shown.length > 0 && shown.every((r) => selected.includes(r.key))

  function remind(keys: string[]) {
    const picked = rows.filter((r) => keys.includes(r.key))
    setReminded((m) => ({
      ...m,
      ...Object.fromEntries(keys.map((k) => [k, TODAY])),
    }))
    setSelected([])
    toast.success(
      `${picked.length} reminder${picked.length === 1 ? "" : "s"} sent`,
      {
        description:
          "Email, SMS and WhatsApp to students and guardians using the “Fee due” template. (Demo)",
      },
    )
  }

  const count = (v: View) =>
    rows.filter((r) =>
      v === "overdue"
        ? r.status === "Overdue"
        : v === "soon"
          ? r.status !== "Overdue" && r.due <= soonLimit
          : true,
    ).length

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <Tabs
          value={view}
          onValueChange={(v) => {
            setView(v as View)
            setSelected([])
          }}
        >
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
        <Button
          size="sm"
          disabled={!selected.length}
          onClick={() => remind(selected)}
        >
          <BellRing /> Send reminder{selected.length > 1 ? "s" : ""}
          {selected.length > 0 && ` (${selected.length})`}
        </Button>
      </div>
      {shown.length ? (
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allPicked}
                  onCheckedChange={(c) =>
                    setSelected(c ? shown.map((r) => r.key) : [])
                  }
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Instalment</TableHead>
              <TableHead>Due</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
              <TableHead>Last reminder</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((r) => {
              const last = reminded[r.key] ?? r.remindedOn
              return (
                <TableRow
                  key={r.key}
                  data-state={selected.includes(r.key) ? "selected" : undefined}
                >
                  <TableCell>
                    <Checkbox
                      checked={selected.includes(r.key)}
                      onCheckedChange={(c) =>
                        setSelected((s) =>
                          c ? [...s, r.key] : s.filter((k) => k !== r.key),
                        )
                      }
                      aria-label={`Select ${r.student}`}
                    />
                  </TableCell>
                  <TableCell>
                    <PersonCell
                      name={r.student}
                      sub={`${r.studentId} · ${r.batch}`}
                      href={`/admin/students/${r.studentId}`}
                    />
                  </TableCell>
                  <TableCell>
                    <p>{r.label}</p>
                    <Link
                      href={`/admin/finance/invoices/${r.invoiceId}`}
                      className="font-mono text-xs text-muted-foreground hover:text-ocean-500 dark:hover:text-wave-400"
                    >
                      {r.invoiceId}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <p>{formatDate(r.due)}</p>
                    {r.daysOverdue > 0 && (
                      <p className="text-xs text-destructive">
                        {r.daysOverdue} days late
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <p className="font-medium">
                      {formatMoney(r.outstanding, r.currency)}
                    </p>
                    {r.lateFee > 0 && (
                      <p className="text-xs text-destructive">
                        incl. {formatMoney(r.lateFee, r.currency)} late fee
                      </p>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "whitespace-nowrap text-muted-foreground",
                      last === TODAY && "text-success",
                    )}
                  >
                    {last ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {last === TODAY ? "Today" : formatDate(last)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remind ${r.student}`}
                      onClick={() => remind([r.key])}
                    >
                      <BellRing />
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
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
