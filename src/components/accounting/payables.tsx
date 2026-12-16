"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Banknote, Pencil, Plus, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { DeleteButton } from "@/components/shared/delete-button"
import { FormDialog } from "@/components/shared/form-dialog"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import {
  Amount,
  accountLabel,
  formatAmount,
} from "@/components/accounting/shared"
import {
  ageing,
  ageingBuckets,
  billError,
  billPaymentError,
  type Account,
} from "@/lib/accounting-rules"
import type { ActionResult } from "@/server/actions/define-action"
import {
  deleteBill,
  deleteVendor,
  payBill,
  recordBill,
  saveVendor,
} from "@/server/modules/accounting/actions"
import type {
  BillRow as Bill,
  VendorRow as Vendor,
} from "@/server/modules/accounting/payables"
import { formatDate } from "@/lib/time"

type BillStatus = "Open" | "Part paid" | "Paid" | "Overdue"

const statusTone: Record<BillStatus, StatusTone> = {
  Open: "info",
  "Part paid": "warning",
  Paid: "success",
  Overdue: "danger",
}

const payMethods = ["Cheque", "Bank transfer", "Cash"] as const
const digits = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0
const outstanding = (b: Bill) => b.total - b.paid

function statusOf(b: Bill, today: string): BillStatus {
  if (outstanding(b) <= 0) return "Paid"
  if (b.due < today) return "Overdue"
  return b.paid > 0 ? "Part paid" : "Open"
}

/** Vendor bills, payments and ageing; bills and payments post to the books. */
export function Payables({
  bills,
  vendors,
  expenseAccounts,
  today,
  canEdit,
}: {
  bills: Bill[]
  vendors: Vendor[]
  expenseAccounts: Account[]
  today: string
  canEdit: boolean
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const [adding, setAdding] = useState(false)
  const [vendorDraft, setVendorDraft] = useState<Vendor | "new" | null>(null)
  const [paying, setPaying] = useState<Bill | null>(null)
  const vendorName = (id: string) =>
    vendors.find((v) => v.id === id)?.name ?? id

  /** Runs a server action; on success reports, closes and refreshes. */
  const run = <T,>(
    call: () => Promise<ActionResult<T>>,
    done: (data: T) => void,
  ) =>
    start(async () => {
      const result = await call()
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      done(result.data)
      router.refresh()
    })

  const open = bills.filter((b) => outstanding(b) > 0)
  const byVendor = vendors.map((v) => ({
    vendor: v,
    buckets: ageing(
      open
        .filter((b) => b.vendorId === v.id)
        .map((b) => ({ due: b.due, outstanding: outstanding(b) })),
      today,
    ),
  }))
  const totals = ageing(
    open.map((b) => ({ due: b.due, outstanding: outstanding(b) })),
    today,
  )
  const totalOf = (r: Record<string, number>) =>
    Object.values(r).reduce((n, v) => n + v, 0)

  return (
    <Tabs defaultValue="bills">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <TabsList>
          <TabsTrigger value="bills" className="px-3">
            Bills
          </TabsTrigger>
          <TabsTrigger value="vendors" className="px-3">
            Vendors
          </TabsTrigger>
          <TabsTrigger value="ageing" className="px-3">
            Ageing
          </TabsTrigger>
        </TabsList>
        {canEdit && (
          <div className="ms-auto flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setVendorDraft("new")}>
              <UserPlus /> Add vendor
            </Button>
            <Button
              disabled={!vendors.length || !expenseAccounts.length}
              onClick={() => setAdding(true)}
            >
              <Plus /> Add bill
            </Button>
          </div>
        )}
      </div>

      <TabsContent value="bills">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead className="text-end">Total</TableHead>
                  <TableHead className="text-end">Outstanding</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bills.map((b) => {
                  const status = statusOf(b, today)
                  return (
                    <TableRow key={b.id}>
                      <TableCell>
                        <p className="font-medium">{vendorName(b.vendorId)}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{b.number}</span> ·{" "}
                          {b.description}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(b.date)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(b.due)}
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={b.total} />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={outstanding(b)} strong />
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={status}
                          tone={statusTone[status]}
                        />
                      </TableCell>
                      <TableCell className="text-end">
                        {canEdit && status !== "Paid" && (
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setPaying(b)}
                            >
                              <Banknote /> Pay
                            </Button>
                            {b.paid === 0 && (
                              <DeleteButton
                                size="icon"
                                what="bill"
                                name={`Bill ${b.number} from ${vendorName(b.vendorId)} (its posting is reversed in the books)`}
                                remove={() => deleteBill({ id: b.id })}
                              />
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="vendors">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>NTN</TableHead>
                  <TableHead className="text-end">Open bills</TableHead>
                  <TableHead className="text-end">Outstanding</TableHead>
                  {canEdit && <TableHead className="w-20" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {byVendor.map(({ vendor, buckets }) => (
                  <TableRow key={vendor.id}>
                    <TableCell className="font-medium">{vendor.name}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {vendor.phone}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {vendor.ntn ?? "—"}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {open.filter((b) => b.vendorId === vendor.id).length}
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount value={totalOf(buckets)} />
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${vendor.name}`}
                            onClick={() => setVendorDraft(vendor)}
                          >
                            <Pencil />
                          </Button>
                          <DeleteButton
                            size="icon"
                            what="vendor"
                            name={vendor.name}
                            remove={() => deleteVendor({ id: vendor.id })}
                          />
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="ageing">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <p className="mb-3 text-sm text-muted-foreground">
              Outstanding amounts by days past the due date, as of{" "}
              {formatDate(today)}.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  {ageingBuckets.map((b) => (
                    <TableHead key={b} className="text-end">
                      {b === "Current" ? "Not yet due" : `${b} days`}
                    </TableHead>
                  ))}
                  <TableHead className="text-end">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byVendor
                  .filter(({ buckets }) => totalOf(buckets) > 0)
                  .map(({ vendor, buckets }) => (
                    <TableRow key={vendor.id}>
                      <TableCell className="font-medium">
                        {vendor.name}
                      </TableCell>
                      {ageingBuckets.map((b) => (
                        <TableCell key={b} className="text-end">
                          <Amount value={buckets[b]} />
                        </TableCell>
                      ))}
                      <TableCell className="text-end">
                        <Amount value={totalOf(buckets)} strong />
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Total</TableCell>
                  {ageingBuckets.map((b) => (
                    <TableCell key={b} className="text-end">
                      <Amount value={totals[b]} strong />
                    </TableCell>
                  ))}
                  <TableCell className="text-end">
                    <Amount value={totalOf(totals)} strong />
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>

      {adding && (
        <AddBillDialog
          vendors={vendors}
          expenseAccounts={expenseAccounts}
          today={today}
          bills={bills}
          onClose={() => setAdding(false)}
          onSave={(bill) =>
            run(
              () =>
                recordBill({
                  vendorId: bill.vendorId,
                  number: bill.number,
                  date: bill.date,
                  due: bill.due,
                  description: bill.description,
                  amount: bill.total,
                  account: bill.account,
                }),
              (r) => {
                toast.success(`Bill ${bill.number} posted (${r.voucher})`, {
                  description: `Dr ${accountLabel(expenseAccounts.find((a) => a.code === bill.account)!)}, Cr Accounts payable ${formatAmount(bill.total)}.`,
                })
                setAdding(false)
              },
            )
          }
        />
      )}
      {paying && (
        <PayBillDialog
          bill={paying}
          vendor={vendorName(paying.vendorId)}
          today={today}
          onClose={() => setPaying(null)}
          onPay={(amount, date, method) =>
            run(
              () => payBill({ billId: paying.id, amount, method, date }),
              (r) => {
                toast.success(`Payment posted (${r.voucher})`, {
                  description: `Dr Accounts payable, Cr ${method === "Cash" ? "Cash in hand" : "Bank"} ${formatAmount(amount)} · bill ${r.status.toLowerCase()}.`,
                })
                setPaying(null)
              },
            )
          }
        />
      )}
      {vendorDraft && (
        <VendorDialog
          vendor={vendorDraft === "new" ? null : vendorDraft}
          saving={saving}
          onClose={() => setVendorDraft(null)}
          onSave={(v) =>
            run(
              () => saveVendor(v),
              () => {
                toast.success(`Vendor ${v.name} ${v.id ? "updated" : "added"}`)
                setVendorDraft(null)
              },
            )
          }
        />
      )}
    </Tabs>
  )
}

function VendorDialog({
  vendor,
  saving,
  onClose,
  onSave,
}: {
  vendor: Vendor | null
  saving: boolean
  onClose: () => void
  onSave: (v: {
    id: string
    name: string
    phone: string
    email: string
    ntn: string
  }) => void
}) {
  const [d, setD] = useState({
    id: vendor?.id ?? "",
    name: vendor?.name ?? "",
    phone: vendor?.phone ?? "",
    email: vendor?.email ?? "",
    ntn: vendor?.ntn ?? "",
  })
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={vendor ? `Edit ${vendor.name}` : "Add vendor"}
      description="Bills from this vendor post to Accounts payable."
      saveLabel={saving ? "Saving…" : vendor ? "Save changes" : "Add vendor"}
      onSave={() => d.name.trim().length >= 2 && onSave(d)}
    >
      <InputField
        id="ven-name"
        label="Name"
        value={d.name}
        onChange={(name) => setD({ ...d, name })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField
          id="ven-phone"
          label="Phone"
          value={d.phone}
          onChange={(phone) => setD({ ...d, phone })}
        />
        <InputField
          id="ven-ntn"
          label="NTN (optional)"
          value={d.ntn}
          onChange={(ntn) => setD({ ...d, ntn })}
        />
      </div>
      <InputField
        id="ven-email"
        label="Email (optional)"
        type="email"
        value={d.email}
        onChange={(email) => setD({ ...d, email })}
      />
    </FormDialog>
  )
}

function AddBillDialog({
  vendors,
  expenseAccounts,
  today,
  bills,
  onClose,
  onSave,
}: {
  vendors: Vendor[]
  expenseAccounts: Account[]
  today: string
  bills: Bill[]
  onClose: () => void
  onSave: (bill: Bill) => void
}) {
  const [d, setD] = useState({
    vendorId: "",
    number: "",
    date: today,
    due: today,
    description: "",
    amount: "",
    account: "",
  })
  const [tried, setTried] = useState(false)
  const error = billError(
    { ...d, amount: digits(d.amount) },
    bills.filter((b) => b.vendorId === d.vendorId).map((b) => b.number),
  )

  function save() {
    setTried(true)
    if (error) return
    onSave({
      id: `BILL-${String(bills.length + 1).padStart(2, "0")}`,
      vendorId: d.vendorId,
      number: d.number.trim(),
      date: d.date,
      due: d.due,
      description: d.description.trim() || "Vendor bill",
      total: digits(d.amount),
      paid: 0,
      account: d.account,
    })
  }

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Add bill"
      description="Posting it records the expense and what we owe the vendor (Dr expense, Cr accounts payable)."
      saveLabel="Post bill"
      onSave={save}
    >
      <ChoiceField
        id="bill-vendor"
        label="Vendor"
        value={d.vendorId}
        options={vendors.map((v) => ({ value: v.id, label: v.name }))}
        onChange={(vendorId) => setD({ ...d, vendorId })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField
          id="bill-number"
          label="Vendor's bill number"
          value={d.number}
          onChange={(number) => setD({ ...d, number })}
        />
        <InputField
          id="bill-amount"
          label="Amount (PKR)"
          inputMode="numeric"
          value={d.amount}
          onChange={(amount) => setD({ ...d, amount })}
        />
        <InputField
          id="bill-date"
          label="Bill date"
          type="date"
          value={d.date}
          onChange={(date) => setD({ ...d, date })}
        />
        <InputField
          id="bill-due"
          label="Due date"
          type="date"
          value={d.due}
          onChange={(due) => setD({ ...d, due })}
        />
      </div>
      <ChoiceField
        id="bill-account"
        label="Expense account"
        value={d.account}
        options={expenseAccounts.map((a) => ({
          value: a.code,
          label: accountLabel(a),
        }))}
        onChange={(account) => setD({ ...d, account })}
      />
      <InputField
        id="bill-description"
        label="Description"
        value={d.description}
        onChange={(description) => setD({ ...d, description })}
      />
      {tried && error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </FormDialog>
  )
}

function PayBillDialog({
  bill,
  vendor,
  today,
  onClose,
  onPay,
}: {
  bill: Bill
  vendor: string
  today: string
  onClose: () => void
  onPay: (
    amount: number,
    date: string,
    method: (typeof payMethods)[number],
  ) => void
}) {
  const [amount, setAmount] = useState(String(outstanding(bill)))
  const [date, setDate] = useState(today)
  const [method, setMethod] = useState<(typeof payMethods)[number]>("Cheque")
  const [tried, setTried] = useState(false)
  const error = billPaymentError(digits(amount), outstanding(bill))

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Pay ${vendor}`}
      description={`Bill ${bill.number} · ${formatAmount(outstanding(bill))} outstanding.`}
      saveLabel="Post payment"
      onSave={() => {
        setTried(true)
        if (!error) onPay(digits(amount), date, method)
      }}
    >
      <InputField
        id="pay-amount"
        label="Amount (PKR)"
        inputMode="numeric"
        value={amount}
        onChange={setAmount}
        error={tried ? error : null}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField
          id="pay-date"
          label="Date"
          type="date"
          value={date}
          onChange={setDate}
        />
        <ChoiceField
          id="pay-method"
          label="Method"
          value={method}
          options={[...payMethods]}
          onChange={(m) => setMethod(m as (typeof payMethods)[number])}
        />
      </div>
    </FormDialog>
  )
}
