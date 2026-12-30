"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Save } from "lucide-react"
import { toast } from "sonner"
import { GroupedBarChart } from "@/components/charts"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ChoiceField } from "@/components/shared/choice-field"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { Amount, formatAmount } from "@/components/accounting/shared"
import { accountCodes, budgetVariance } from "@/lib/accounting-rules"
import { formatCompact } from "@/lib/format"
import { cn } from "@/lib/utils"
import { saveBudgets } from "@/server/modules/accounting/actions"
import type { BudgetLine } from "@/server/modules/accounting/budgets"

const tones: Record<"Under" | "Near" | "Over", StatusTone> = {
  Under: "success",
  Near: "warning",
  Over: "danger",
}

const digits = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0

/** Expense budgets against year-to-date actuals, saved per year. */
export function Budgets({
  initial,
  yearId,
  yearName,
  monthsGone,
  canEdit,
  centres,
}: {
  initial: BudgetLine[]
  yearId: string
  yearName: string
  /** Complete months of the year so far, for the "on pace" hint. */
  monthsGone: number
  /** False for a closed year or a read-only role. */
  canEdit: boolean
  centres: { code: string; name: string }[]
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const [rows, setRows] = useState(initial)
  const [dirty, setDirty] = useState(false)
  const [addAccount, setAddAccount] = useState(initial[0]?.account ?? "")
  const [addCentre, setAddCentre] = useState(centres[0]?.code ?? "")
  const accounts = [
    ...new Map(initial.map((r) => [r.account, r.accountName])),
  ].map(([value, label]) => ({ value, label: `${value} · ${label}` }))

  const addLine = () => {
    const key = `${addAccount}|${addCentre}`
    if (rows.some((r) => r.key === key)) return
    const centre = centres.find((c) => c.code === addCentre)
    setRows((list) =>
      [
        ...list,
        {
          key,
          account: addAccount,
          accountName:
            initial.find((r) => r.account === addAccount)?.accountName ??
            addAccount,
          costCentre: addCentre,
          centreName: centre?.name ?? addCentre,
          budget: 0,
          actual: 0,
        },
      ].sort((a, b) => a.account.localeCompare(b.account)),
    )
  }
  const totalBudget = rows.reduce((n, r) => n + r.budget, 0)
  const totalActual = rows.reduce((n, r) => n + r.actual, 0)
  const total = budgetVariance(totalBudget, totalActual)

  const setBudget = (key: string, value: string) => {
    setRows((list) =>
      list.map((r) => (r.key === key ? { ...r, budget: digits(value) } : r)),
    )
    setDirty(true)
  }

  const save = () =>
    start(async () => {
      const result = await saveBudgets({
        yearId,
        lines: rows.map((r) => ({
          accountCode: r.account,
          ...(r.costCentre ? { costCentre: r.costCentre } : {}),
          amount: r.budget,
        })),
      })
      if (!result.ok) {
        toast.error(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      setDirty(false)
      toast.success(`${yearName} budgets saved`, {
        description: `Total ${formatAmount(totalBudget)}.`,
      })
      router.refresh()
    })

  return (
    <div className="grid gap-4">
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <SectionTitle
            title={`Budget vs actual · ${yearName}`}
            description={`${monthsGone} of 12 months gone — about ${Math.round((monthsGone / 12) * 100)}% of a yearly budget would be on pace.`}
            action={
              canEdit && (
                <Button disabled={!dirty || saving} onClick={save}>
                  <Save /> Save budgets
                </Button>
              )
            }
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead className="w-40 text-end">Budget</TableHead>
                <TableHead className="text-end">Actual to date</TableHead>
                <TableHead className="text-end">Remaining</TableHead>
                <TableHead className="w-48">Used</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const v = budgetVariance(r.budget, r.actual)
                return (
                  <TableRow key={r.key}>
                    <TableCell>
                      <p className="font-medium">{r.accountName}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{r.account}</span>
                        {r.centreName ? ` · ${r.centreName}` : " · All centres"}
                      </p>
                    </TableCell>
                    <TableCell className="text-end">
                      <Input
                        inputMode="numeric"
                        aria-label={`Budget for ${r.accountName}`}
                        className="text-end tabular-nums"
                        value={r.budget ? r.budget.toLocaleString("en-PK") : ""}
                        disabled={!canEdit}
                        onChange={(e) => setBudget(r.key, e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount value={r.actual} />
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount value={v.variance} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={Math.min(v.percentUsed, 100)}
                          className={cn(
                            "w-20",
                            v.status === "Over" &&
                              "[&_[data-slot=progress-indicator]]:bg-destructive",
                            v.status === "Near" &&
                              "[&_[data-slot=progress-indicator]]:bg-warning",
                          )}
                        />
                        <StatusBadge
                          status={`${v.status} · ${v.percentUsed}%`}
                          tone={tones[v.status]}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">Total</TableCell>
                <TableCell className="text-end">
                  <Amount value={totalBudget} strong />
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={totalActual} strong />
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={total.variance} strong />
                </TableCell>
                <TableCell>
                  <StatusBadge
                    status={`${total.status} · ${total.percentUsed}%`}
                    tone={tones[total.status]}
                  />
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
          {canEdit && centres.length > 0 && accounts.length > 0 && (
            <div className="mt-4 flex flex-wrap items-end gap-3 border-t pt-4">
              <div className="w-72">
                <ChoiceField
                  id="bud-account"
                  label="Budget one cost centre"
                  value={addAccount}
                  options={accounts}
                  onChange={setAddAccount}
                />
              </div>
              <div className="w-48">
                <ChoiceField
                  id="bud-centre"
                  label="Cost centre"
                  value={addCentre}
                  options={centres.map((c) => ({
                    value: c.code,
                    label: c.name,
                  }))}
                  onChange={setAddCentre}
                />
              </div>
              <Button variant="outline" onClick={addLine}>
                <Plus /> Add line
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <SectionTitle
            title="Budget vs actual by category"
            description="Salaries are left out so the smaller lines stay readable."
          />
          <GroupedBarChart
            data={rows
              .filter((r) => r.account !== accountCodes.salaries)
              .map((r) => ({
                label: r.accountName,
                budget: r.budget,
                actual: r.actual,
              }))}
            xKey="label"
            yFormatter={formatCompact}
            series={[
              { key: "budget", label: "Budget" },
              { key: "actual", label: "Actual" },
            ]}
            className="h-80"
          />
        </CardContent>
      </Card>
    </div>
  )
}
