"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import {
  FileCheck2,
  FilePlus2,
  FileX2,
  History,
  Pencil,
  RefreshCw,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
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
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { DeleteButton } from "@/components/shared/delete-button"
import { contractTone, payLabel } from "@/components/hr/hr-tones"
import type {
  ContractKind,
  ContractRow,
  ContractTerms,
  PayBasis,
} from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import {
  deleteContract,
  saveContract,
  uploadHrFile,
} from "@/server/modules/hr/actions"

type Form = {
  kind: ContractKind
  designation: string
  startDate: string
  endDate: string
  payBasis: PayBasis
  salary: string
  hourlyRate: string
  allowances: string
  noticeDays: string
  annual: string
  casual: string
  sick: string
  bankAccount: string
}

function formFor(r: ContractRow, today: string): Form {
  const renewing = !!r.kind
  return {
    kind: r.kind ?? (r.payBasis === "Hourly" ? "Visiting" : "Permanent"),
    designation: r.designation,
    startDate: renewing && r.end && r.end >= today ? r.end : today,
    endDate: "",
    payBasis: r.payBasis,
    salary: r.salary ? String(r.salary) : "",
    hourlyRate: r.rate ? String(r.rate) : "",
    allowances: String(r.allowances || 0),
    noticeDays: String(r.noticeDays),
    annual: String(r.leave.Annual),
    casual: String(r.leave.Casual),
    sick: String(r.leave.Sick),
    bankAccount: r.bankAccount,
  }
}

/** The form filled with a saved contract, to correct it. */
const formOf = (c: ContractTerms): Form => ({
  kind: c.kind,
  designation: c.designation,
  startDate: c.start,
  endDate: c.end ?? "",
  payBasis: c.payBasis,
  salary: c.salary ? String(c.salary) : "",
  hourlyRate: c.rate ? String(c.rate) : "",
  allowances: String(c.allowances),
  noticeDays: String(c.noticeDays),
  annual: String(c.leave.Annual),
  casual: String(c.leave.Casual),
  sick: String(c.leave.Sick),
  bankAccount: c.bankAccount,
})

/**
 * Latest contract per person; HR adds or renews one (old rows are kept) and
 * corrects any of them under History. Admins can delete one.
 */
export function ContractsTable({
  rows,
  today,
  canEdit,
  canDelete,
  lockedId,
}: {
  rows: ContractRow[]
  today: string
  canEdit: boolean
  canDelete: boolean
  /** The viewer's own user id when they may not change their own contract. */
  lockedId?: string
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<ContractRow | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  /** The saved contract being corrected, or null for a new one. */
  const [correcting, setCorrecting] = useState<string | null>(null)
  const [historyOf, setHistoryOf] = useState<string | null>(null)
  const history = rows.find((r) => r.userId === historyOf)
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [saving, start] = useTransition()
  const set = (patch: Partial<Form>) => setForm((f) => f && { ...f, ...patch })

  function open(r: ContractRow, saved?: ContractTerms) {
    setHistoryOf(null)
    setEditing(r)
    setCorrecting(saved?.id ?? null)
    setForm(saved ? formOf(saved) : formFor(r, today))
    setFile(null)
    setErrors({})
  }

  function save() {
    if (!editing || !form) return
    start(async () => {
      let fileKey: string | undefined
      if (file) {
        const data = new FormData()
        data.set("file", file)
        const up = await uploadHrFile(data)
        if (!up.ok) {
          toast.error(up.error)
          return
        }
        fileKey = up.data.key
      }
      const r = await saveContract({
        id: correcting ?? undefined,
        userId: editing.userId,
        kind: form.kind,
        designation: form.designation,
        startDate: form.startDate,
        endDate: form.endDate,
        payBasis: form.payBasis,
        salary: form.salary || undefined,
        hourlyRate: form.hourlyRate || undefined,
        allowances: form.allowances || 0,
        noticeDays: form.noticeDays || 0,
        leavePolicy: {
          annual: form.annual || 0,
          casual: form.casual || 0,
          sick: form.sick || 0,
        },
        bankAccount: form.bankAccount,
        fileKey,
      })
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {})
        toast.error(r.error)
        return
      }
      toast.success(`Contract saved for ${editing.name}`, {
        description:
          form.startDate > today
            ? `Payroll uses these terms from ${formatDate(form.startDate)}.`
            : "Payroll uses these terms from the next run.",
      })
      setEditing(null)
      router.refresh()
    })
  }

  const columns: ColumnDef<ContractRow>[] = [
    {
      accessorKey: "name",
      header: ({ column }) => <SortableHeader column={column} title="Person" />,
      meta: { label: "Person" },
      cell: ({ row }) => (
        <PersonCell
          name={row.original.name}
          sub={row.original.designation}
          href={row.original.href}
        />
      ),
    },
    {
      accessorKey: "kind",
      header: "Contract",
      filterFn: "equalsString",
      cell: ({ getValue }) => getValue<string>() ?? "—",
    },
    {
      accessorKey: "start",
      header: "Started",
      cell: ({ getValue }) =>
        getValue<string>() ? formatDate(getValue<string>()) : "—",
    },
    {
      accessorKey: "end",
      header: ({ column }) => <SortableHeader column={column} title="Ends" />,
      meta: { label: "Ends" },
      sortUndefined: "last",
      cell: ({ row }) =>
        row.original.end
          ? formatDate(row.original.end)
          : row.original.kind
            ? "No end date"
            : "—",
    },
    {
      id: "pay",
      header: "Pay",
      cell: ({ row: { original: r } }) => (
        <>
          {payLabel(r)}
          {r.next && (
            <span className="block text-xs text-muted-foreground">
              From {formatDate(r.next.start)}: {payLabel(r.next)}
            </span>
          )}
        </>
      ),
    },
    {
      id: "file",
      header: "Signed copy",
      cell: ({ row }) =>
        row.original.fileKey ? (
          <a
            href={`/api/files/${row.original.fileKey}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm hover:underline"
          >
            <FileCheck2 className="size-4 text-success" /> View
          </a>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <FileX2 className="size-4 text-warning" /> Not uploaded
          </span>
        ),
    },
    {
      accessorKey: "state",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.state}
          tone={contractTone[row.original.state]}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          {row.original.history.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setHistoryOf(row.original.userId)}
            >
              <History /> History
            </Button>
          )}
          {canEdit &&
            (row.original.userId === lockedId ? (
              <span className="self-center text-xs text-muted-foreground">
                An admin changes yours
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => open(row.original)}
              >
                {row.original.kind ? (
                  <>
                    <RefreshCw /> Renew
                  </>
                ) : (
                  <>
                    <FilePlus2 /> Add contract
                  </>
                )}
              </Button>
            ))}
        </div>
      ),
    },
  ]

  const err = (k: string) => errors[k]?.[0]

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search person or role…"
        exportFileName="contracts"
        filters={[
          {
            columnId: "kind",
            title: "Contract types",
            options: ["Permanent", "Fixed term", "Visiting"],
          },
          {
            columnId: "state",
            title: "Statuses",
            options: Object.keys(contractTone),
          },
        ]}
      />

      <Dialog open={!!history} onOpenChange={(o) => !o && setHistoryOf(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Contracts · {history?.name}</DialogTitle>
            <DialogDescription>
              Correct a mistake here. Payslips already made don&apos;t change;
              prepare a draft payroll again to use the new figures.
            </DialogDescription>
          </DialogHeader>
          <ul className="grid max-h-[60vh] gap-3 overflow-y-auto">
            {history?.history.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    {formatDate(c.start)} –{" "}
                    {c.end ? formatDate(c.end) : "no end date"}
                    <StatusBadge
                      status={c.use}
                      tone={
                        c.use === "In force"
                          ? "success"
                          : c.use === "Later"
                            ? "info"
                            : "neutral"
                      }
                    />
                  </p>
                  <p className="text-muted-foreground">
                    {c.kind} · {c.designation} · {payLabel(c)}
                  </p>
                </div>
                <div className="flex gap-1">
                  {canEdit && history.userId !== lockedId && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => open(history, c)}
                    >
                      <Pencil /> Correct
                    </Button>
                  )}
                  {canDelete && (
                    <DeleteButton
                      what="contract"
                      name={`The contract from ${formatDate(c.start)}`}
                      size="sm"
                      remove={() => deleteContract({ id: c.id })}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {correcting
                ? "Correct contract"
                : editing?.kind
                  ? "Renew contract"
                  : "Add contract"}{" "}
              · {editing?.name}
            </DialogTitle>
            <DialogDescription>
              {correcting
                ? "This replaces what was saved. For a raise or new terms, use Renew instead."
                : "A new contract row is added; earlier contracts stay as history."}
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="grid max-h-[60vh] gap-4 overflow-y-auto sm:grid-cols-2">
              <ChoiceField
                id="ct-kind"
                label="Contract type"
                value={form.kind}
                options={["Permanent", "Fixed term", "Visiting"]}
                onChange={(v) => set({ kind: v as ContractKind })}
              />
              <InputField
                id="ct-designation"
                label="Designation"
                value={form.designation}
                error={err("designation")}
                onChange={(v) => set({ designation: v })}
              />
              <InputField
                id="ct-start"
                label="Start date"
                type="date"
                value={form.startDate}
                error={err("startDate")}
                onChange={(v) => set({ startDate: v })}
              />
              <InputField
                id="ct-end"
                label={
                  form.kind === "Fixed term"
                    ? "End date"
                    : "End date (optional)"
                }
                type="date"
                min={form.startDate}
                value={form.endDate}
                error={err("endDate")}
                onChange={(v) => set({ endDate: v })}
              />
              <ChoiceField
                id="ct-basis"
                label="Pay basis"
                value={form.payBasis}
                options={["Monthly", "Hourly"]}
                onChange={(v) => set({ payBasis: v as PayBasis })}
              />
              {form.payBasis === "Monthly" ? (
                <InputField
                  id="ct-salary"
                  label="Monthly salary (PKR)"
                  inputMode="numeric"
                  value={form.salary}
                  error={err("salary")}
                  onChange={(v) => set({ salary: v.replace(/\D/g, "") })}
                />
              ) : (
                <InputField
                  id="ct-rate"
                  label="Hourly rate (PKR)"
                  inputMode="numeric"
                  value={form.hourlyRate}
                  error={err("hourlyRate")}
                  onChange={(v) => set({ hourlyRate: v.replace(/\D/g, "") })}
                />
              )}
              {form.payBasis === "Monthly" && (
                <InputField
                  id="ct-allowances"
                  label="Monthly allowances (PKR)"
                  inputMode="numeric"
                  value={form.allowances}
                  onChange={(v) => set({ allowances: v.replace(/\D/g, "") })}
                />
              )}
              {form.payBasis === "Monthly" && (
                <InputField
                  id="ct-rate-extra"
                  label="Rate for extra hours (trainers)"
                  inputMode="numeric"
                  value={form.hourlyRate}
                  onChange={(v) => set({ hourlyRate: v.replace(/\D/g, "") })}
                />
              )}
              <InputField
                id="ct-notice"
                label="Notice period (days)"
                inputMode="numeric"
                value={form.noticeDays}
                onChange={(v) => set({ noticeDays: v.replace(/\D/g, "") })}
              />
              <InputField
                id="ct-bank"
                label="Salary account"
                value={form.bankAccount}
                maxLength={40}
                onChange={(v) => set({ bankAccount: v })}
              />
              <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                <InputField
                  id="ct-annual"
                  label="Annual leave"
                  inputMode="numeric"
                  value={form.annual}
                  onChange={(v) => set({ annual: v.replace(/\D/g, "") })}
                />
                <InputField
                  id="ct-casual"
                  label="Casual leave"
                  inputMode="numeric"
                  value={form.casual}
                  onChange={(v) => set({ casual: v.replace(/\D/g, "") })}
                />
                <InputField
                  id="ct-sick"
                  label="Sick leave"
                  inputMode="numeric"
                  value={form.sick}
                  onChange={(v) => set({ sick: v.replace(/\D/g, "") })}
                />
              </div>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="ct-file">
                  {correcting
                    ? "New signed copy (optional; keeps the saved one)"
                    : "Signed copy (optional)"}
                </FieldLabel>
                <Input
                  id="ct-file"
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Save contract"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
