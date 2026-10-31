"use client"

import { useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { Paperclip, Plus, Upload } from "lucide-react"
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
import { DonutChart } from "@/components/charts"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { SectionTitle } from "@/components/shared/info-list"
import type {
  Expense,
  ExpenseCategory,
  PaymentMethod,
} from "@/lib/mock/finance"
import { expenseCategories, paymentMethods } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"

const columns: ColumnDef<Expense>[] = [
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
        <p className="font-medium">{row.original.description}</p>
        <p className="text-xs text-muted-foreground">
          {row.original.vendor} ·{" "}
          <span className="font-mono">{row.original.id}</span>
        </p>
      </div>
    ),
  },
  { accessorKey: "vendor", header: "Vendor" },
  { accessorKey: "id", header: "Number" },
  { accessorKey: "category", header: "Category", filterFn: "equalsString" },
  { accessorKey: "method", header: "Method", filterFn: "equalsString" },
  {
    accessorKey: "hasReceipt",
    header: "Bill",
    cell: ({ getValue }) =>
      getValue<boolean>() ? (
        <Paperclip
          className="size-4 text-muted-foreground"
          aria-label="Bill attached"
        />
      ) : (
        <span className="text-xs text-warning">Missing</span>
      ),
  },
  {
    accessorKey: "amount",
    header: ({ column }) => <SortableHeader column={column} title="Amount" />,
    meta: { label: "Amount" },
    cell: ({ row }) => (
      <span className="font-medium tabular-nums">
        {formatMoney(row.original.amount, row.original.currency)}
      </span>
    ),
  },
]

export function ExpensesManager({ initial }: { initial: Expense[] }) {
  const [rows, setRows] = useState(initial)
  const homeCurrency = useTenant().settings.currency
  const [open, setOpen] = useState(false)
  const [d, setD] = useState({
    date: TODAY,
    category: "Office & stationery" as ExpenseCategory,
    description: "",
    vendor: "",
    amount: "",
    method: "Cash" as PaymentMethod,
    file: "",
  })
  const valid = d.description.trim().length > 2 && Number(d.amount) > 0

  const month = TODAY.slice(0, 7)
  const thisMonth = rows.filter((r) => r.date.startsWith(month))
  const byCategory = expenseCategories
    .map((c, i) => ({
      key: `c${i}`,
      label: c,
      value: thisMonth
        .filter((r) => r.category === c)
        .reduce((n, r) => n + r.amount, 0),
    }))
    .filter((c) => c.value > 0)
  const monthTotal = thisMonth.reduce((n, r) => n + r.amount, 0)

  function save() {
    const id = `EXP-${401 + rows.length}`
    setRows((list) => [
      {
        id,
        date: d.date,
        category: d.category,
        description: d.description.trim(),
        vendor: d.vendor.trim() || "—",
        amount: Number(d.amount),
        currency: homeCurrency,
        method: d.method,
        recordedBy: "Ayesha Khan",
        hasReceipt: !!d.file,
      },
      ...list,
    ])
    toast.success(`Expense ${id} saved`, {
      description: `${formatMoney(Number(d.amount))} · ${d.category}`,
    })
    setOpen(false)
    setD({ ...d, description: "", vendor: "", amount: "", file: "" })
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <div className="mb-3 flex justify-end">
            <Button onClick={() => setOpen(true)}>
              <Plus /> Add expense
            </Button>
          </div>
          <DataTable
            columns={columns}
            data={rows}
            searchPlaceholder="Search expense, vendor, number…"
            exportFileName="expenses"
            columnVisibility={{ vendor: false, id: false }}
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
            description={formatMoney(monthTotal)}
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
              Attach the bill so it can be checked at audit. Salaries go through
              payroll, not here.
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
                max={TODAY}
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
            <Field>
              <FieldLabel htmlFor="ex-file">Bill (PDF or photo)</FieldLabel>
              <label
                htmlFor="ex-file"
                className="flex h-8 cursor-pointer items-center gap-2 truncate rounded-lg border border-dashed px-2.5 text-sm text-muted-foreground hover:bg-accent/50"
              >
                <Upload className="size-4 shrink-0" />
                <span className="truncate">{d.file || "Choose file"}</span>
              </label>
              <input
                id="ex-file"
                type="file"
                accept=".pdf,image/*"
                className="sr-only"
                onChange={(e) =>
                  setD({ ...d, file: e.target.files?.[0]?.name ?? "" })
                }
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid} onClick={save}>
              Save expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
