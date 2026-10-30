"use client"

import { useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { FileCheck2, FileX2, RefreshCw, Upload } from "lucide-react"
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
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { ContractKind } from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

export type ContractRow = {
  employeeId: string
  name: string
  designation: string
  href: string
  kind: ContractKind
  start: string
  end?: string
  pay: string
  state: "Active" | "Ending soon" | "Expired"
  documents: { name: string; uploaded: boolean }[]
  missing: number
}

const stateTone: Record<ContractRow["state"], StatusTone> = {
  Active: "success",
  "Ending soon": "warning",
  Expired: "danger",
}

export function ContractsTable({ initial }: { initial: ContractRow[] }) {
  const [rows, setRows] = useState(initial)
  const [docs, setDocs] = useState<ContractRow | null>(null)
  const [renew, setRenew] = useState<ContractRow | null>(null)
  const [newEnd, setNewEnd] = useState("")
  const [salary, setSalary] = useState("")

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
    { accessorKey: "kind", header: "Contract", filterFn: "equalsString" },
    {
      accessorKey: "start",
      header: "Started",
      cell: ({ getValue }) => formatDate(getValue<string>()),
    },
    {
      accessorKey: "end",
      header: ({ column }) => <SortableHeader column={column} title="Ends" />,
      meta: { label: "Ends" },
      sortUndefined: "last",
      cell: ({ getValue }) =>
        getValue<string>() ? formatDate(getValue<string>()) : "No end date",
    },
    { accessorKey: "pay", header: "Pay" },
    {
      accessorKey: "missing",
      header: "Documents",
      cell: ({ row }) => (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-sm hover:underline"
          onClick={() => setDocs(row.original)}
        >
          {row.original.missing ? (
            <>
              <FileX2 className="size-4 text-warning" />
              {row.original.missing} missing
            </>
          ) : (
            <>
              <FileCheck2 className="size-4 text-success" /> Complete
            </>
          )}
        </button>
      ),
    },
    {
      accessorKey: "state",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => (
        <StatusBadge
          status={getValue<string>()}
          tone={stateTone[getValue<ContractRow["state"]>()]}
        />
      ),
    },
    {
      id: "renew",
      header: "",
      cell: ({ row }) =>
        row.original.end && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setRenew(row.original)
              setNewEnd("")
              setSalary("")
            }}
          >
            <RefreshCw /> Renew
          </Button>
        ),
    },
  ]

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
            options: Object.keys(stateTone),
          },
        ]}
      />

      <Dialog open={!!docs} onOpenChange={(o) => !o && setDocs(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Documents · {docs?.name}</DialogTitle>
            <DialogDescription>
              Kept with the contract for audits.
            </DialogDescription>
          </DialogHeader>
          <ul className="grid gap-2">
            {docs?.documents.map((doc) => (
              <li
                key={doc.name}
                className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  {doc.uploaded ? (
                    <FileCheck2 className="size-4 text-success" />
                  ) : (
                    <FileX2 className="size-4 text-warning" />
                  )}
                  {doc.name}
                </span>
                {doc.uploaded ? (
                  <span className="text-xs text-muted-foreground">PDF</span>
                ) : (
                  <label className="inline-flex cursor-pointer items-center gap-1 text-xs text-ocean-600 hover:underline dark:text-wave-400">
                    <Upload className="size-3.5" /> Upload
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="sr-only"
                      onChange={(e) => {
                        if (!e.target.files?.[0] || !docs) return
                        const update = (r: ContractRow) => {
                          const documents = r.documents.map((x) =>
                            x.name === doc.name ? { ...x, uploaded: true } : x,
                          )
                          return {
                            ...r,
                            documents,
                            missing: documents.filter((x) => !x.uploaded)
                              .length,
                          }
                        }
                        setRows((list) =>
                          list.map((r) =>
                            r.employeeId === docs.employeeId ? update(r) : r,
                          ),
                        )
                        setDocs(update(docs))
                        toast.success(`${doc.name} uploaded`)
                      }}
                    />
                  </label>
                )}
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={!!renew} onOpenChange={(o) => !o && setRenew(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Renew contract · {renew?.name}</DialogTitle>
            <DialogDescription>
              Current end {renew?.end ? formatDate(renew.end) : "—"} ·{" "}
              {renew?.pay}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="renew-end">New end date</FieldLabel>
              <Input
                id="renew-end"
                type="date"
                min={renew?.end}
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="renew-pay">
                New monthly salary or hourly rate (optional)
              </FieldLabel>
              <Input
                id="renew-pay"
                inputMode="numeric"
                value={salary}
                onChange={(e) => setSalary(e.target.value.replace(/\D/g, ""))}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenew(null)}>
              Cancel
            </Button>
            <Button
              disabled={!newEnd || (!!renew?.end && newEnd <= renew.end)}
              onClick={() => {
                setRows((list) =>
                  list.map((r) =>
                    r.employeeId === renew!.employeeId
                      ? {
                          ...r,
                          end: newEnd,
                          state: "Active",
                          pay: salary
                            ? r.kind === "Visiting"
                              ? `${formatMoney(Number(salary))} / hour`
                              : `${formatMoney(Number(salary))} / month`
                            : r.pay,
                        }
                      : r,
                  ),
                )
                toast.success(`Contract renewed to ${formatDate(newEnd)}`, {
                  description:
                    "A renewal letter is ready to sign. Payroll uses the new pay from next month. (Demo)",
                })
                setRenew(null)
              }}
            >
              Renew
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
