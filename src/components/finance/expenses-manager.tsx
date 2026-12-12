"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { Ban, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { DonutChart } from "@/components/charts"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { SectionTitle } from "@/components/shared/info-list"
import {
  expenseCategories,
  paymentMethods,
  type ExpenseCategory,
  type PaymentMethod,
} from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"
import { recordExpense, voidExpense } from "@/server/modules/accounting/actions"
import type { ExpenseRow } from "@/server/modules/accounting/expenses"

/** Running costs: record, void a mistake, and this month by category. */
export function ExpensesManager({
  rows,
  today,
  canEdit,
}: {
  rows: ExpenseRow[]
  /** Campus date. */
  today: string
  canEdit: boolean
}) {
  const router = useRouter()
  const homeCurrency = useTenant().settings.currency
  const [saving, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [voiding, setVoiding] = useState<ExpenseRow | null>(null)
  const [reason, setReason] = useState("")
  const blank = {
    date: today,
    category: "Office & stationery" as ExpenseCategory,
    description: "",
    vendor: "",
    amount: "",
    method: "Cash" as PaymentMethod,
  }
  const [d, setD] = useState(blank)
  const valid =
    d.description.trim().length > 2 && Number(d.amount) > 0 && d.date <= today

  const month = today.slice(0, 7)
  const thisMonth = rows.filter((r) => !r.voided && r.date.startsWith(month))
  const byCategory = expenseCategories
    .map((c, i) => ({
      key: `c${i}`,
      label: c,
      value: thisMonth
        .filter((r) => r.category === c)
        .reduce((n, r) => n + r.amountPkr, 0),
    }))
    .filter((c) => c.value > 0)
  const monthTotal = thisMonth.reduce((n, r) => n + r.amountPkr, 0)

  const save = () =>
    start(async () => {
      const result = await recordExpense({
        category: d.category,
        description: d.description,
        vendor: d.vendor,
        amount: Number(d.amount),
        currency: homeCurrency,
        method: d.method,
        spentOn: d.date,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`Expense ${result.data.number} saved`, {
        description: result.data.posted
          ? "Posted to the books."
          : "It is posted to the books once the chart of accounts is set up.",
      })
      setOpen(false)
      setD(blank)
      router.refresh()
    })

  const voidIt = () =>
    start(async () => {
      if (!voiding) return
      const result = await voidExpense({ expenseId: voiding.id, reason })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`Expense ${result.data.number} voided`)
      setVoiding(null)
      setReason("")
      router.refresh()
    })

  const columns: ColumnDef<ExpenseRow>[] = [
    {
      accessorKey: "date",
      header: ({ column }) => <SortableHeader column={column} title="Date" />,
      meta: { label: "Date" },
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">
          {formatDate(getValue<string>())}
        </span>
      ),
    },
    {
      accessorKey: "description",
      header: "Expense",
      cell: ({ row }) => (
        <div className="leading-tight">
          <p className="font-medium">
            {row.original.description}
            {row.original.voided && (
              <span className="ml-1.5 text-xs font-normal text-destructive">
                Void
              </span>
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.original.vendor} ·{" "}
            <span className="font-mono">{row.original.number}</span>
          </p>
        </div>
      ),
    },
    { accessorKey: "vendor", header: "Vendor" },
    { accessorKey: "number", header: "Number" },
    { accessorKey: "category", header: "Category", filterFn: "equalsString" },
    { accessorKey: "method", header: "Method", filterFn: "equalsString" },
    {
      accessorKey: "amount",
      header: ({ column }) => <SortableHeader column={column} title="Amount" />,
      meta: { label: "Amount" },
      cell: ({ row }) => (
        <span
          className={
            row.original.voided
              ? "text-muted-foreground tabular-nums line-through"
              : "font-medium tabular-nums"
          }
        >
          {formatMoney(row.original.amount, row.original.currency)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) =>
        canEdit &&
        !row.original.voided && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setVoiding(row.original)}
          >
            <Ban /> Void
          </Button>
        ),
    },
  ]

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          {canEdit && (
            <div className="mb-3 flex justify-end">
              <Button onClick={() => setOpen(true)}>
                <Plus /> Add expense
              </Button>
            </div>
          )}
          <DataTable
            columns={columns}
            data={rows}
            searchPlaceholder="Search expense, vendor, number…"
            exportFileName="expenses"
            columnVisibility={{ vendor: false, number: false }}
            filters={[
              {
                columnId: "category",
                title: "Categories",
                options: [...expenseCategories],
              },
              { columnId: "method", title: "Methods", options: paymentMethods },
            ]}
          />
        </CardContent>
      </Card>
      <Card className="h-fit">
        <CardContent>
          <SectionTitle
            title="This month by category"
            description={`${formatMoney(monthTotal)} (PKR)`}
          />
          <DonutChart
            data={byCategory}
            centerLabel={String(thisMonth.length)}
            centerSubLabel="expenses"
          />
          <ul className="mt-4 grid gap-1.5 text-sm">
            {byCategory
              .sort((a, b) => b.value - a.value)
              .map((c) => (
                <li key={c.key} className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{c.label}</span>
                  <span className="tabular-nums">{formatMoney(c.value)}</span>
                </li>
              ))}
          </ul>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add expense</DialogTitle>
            <DialogDescription>
              Salaries go through payroll, not here. Attaching the bill comes
              with file uploads.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ex-desc">Description</FieldLabel>
              <Input
                id="ex-desc"
                value={d.description}
                onChange={(e) => setD({ ...d, description: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-cat">Category</FieldLabel>
              <Select
                value={d.category}
                items={expenseCategories.map((c) => ({ value: c, label: c }))}
                onValueChange={(v) =>
                  v && setD({ ...d, category: v as ExpenseCategory })
                }
              >
                <SelectTrigger id="ex-cat" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {expenseCategories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-vendor">Paid to</FieldLabel>
              <Input
                id="ex-vendor"
                value={d.vendor}
                onChange={(e) => setD({ ...d, vendor: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-amount">
                Amount ({homeCurrency})
              </FieldLabel>
              <Input
                id="ex-amount"
                inputMode="numeric"
                value={d.amount}
                onChange={(e) =>
                  setD({ ...d, amount: e.target.value.replace(/\D/g, "") })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-date">Date</FieldLabel>
              <Input
                id="ex-date"
                type="date"
                max={today}
                value={d.date}
                onChange={(e) => setD({ ...d, date: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-method">Paid by</FieldLabel>
              <Select
                value={d.method}
                items={paymentMethods.map((m) => ({ value: m, label: m }))}
                onValueChange={(v) =>
                  v && setD({ ...d, method: v as PaymentMethod })
                }
              >
                <SelectTrigger id="ex-method" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {paymentMethods.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid || saving} onClick={save}>
              {saving ? "Saving…" : "Save expense"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Void {voiding?.number}?</DialogTitle>
            <DialogDescription>
              The expense stays on record as void and its posting is reversed in
              the books.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="ex-void-reason">Reason</FieldLabel>
            <Textarea
              id="ex-void-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Entered twice"
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoiding(null)}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              disabled={reason.trim().length < 3 || saving}
              onClick={voidIt}
            >
              Void expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
