"use client"

import { useState } from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Ban, ExternalLink, RefreshCw } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { CertificateStatus } from "@/lib/mock/exams"
import { formatDate } from "@/lib/time"

export const certificateTone: Record<CertificateStatus, StatusTone> = {
  Valid: "success",
  Cancelled: "danger",
  Replaced: "neutral",
}

export type RegisterRow = {
  number: string
  studentId: string
  studentName: string
  template: string
  course: string
  batch: string
  award?: string
  issued: string
  status: CertificateStatus
}

const columns: ColumnDef<RegisterRow>[] = [
  {
    accessorKey: "number",
    header: ({ column }) => <SortableHeader column={column} title="Number" />,
    meta: { label: "Number" },
    cell: ({ getValue }) => (
      <Link
        href={`/admin/certificates/${getValue<string>()}`}
        className="font-mono text-xs font-medium hover:text-ocean-500 dark:hover:text-wave-400"
      >
        {getValue<string>()}
      </Link>
    ),
  },
  {
    accessorKey: "studentName",
    header: "Student",
    cell: ({ row }) => (
      <PersonCell
        name={row.original.studentName}
        sub={row.original.studentId}
      />
    ),
  },
  { accessorKey: "studentId", header: "Student ID" },
  {
    accessorKey: "course",
    header: "Course",
    cell: ({ row }) => (
      <div className="leading-tight">
        <p className="max-w-56 truncate">{row.original.course}</p>
        <p className="text-xs text-muted-foreground">{row.original.batch}</p>
      </div>
    ),
  },
  { accessorKey: "batch", header: "Batch" },
  { accessorKey: "template", header: "Type", filterFn: "equalsString" },
  {
    accessorKey: "award",
    header: "Award",
    cell: ({ getValue }) => getValue<string>() ?? "—",
  },
  {
    accessorKey: "issued",
    header: ({ column }) => <SortableHeader column={column} title="Issued" />,
    meta: { label: "Issued" },
    cell: ({ getValue }) => (
      <span className="whitespace-nowrap">
        {formatDate(getValue<string>())}
      </span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={certificateTone[getValue<CertificateStatus>()]}
      />
    ),
  },
]

export function RegisterTable({
  data,
  templates,
}: {
  data: RegisterRow[]
  templates: string[]
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      searchPlaceholder="Search number, student, course…"
      exportFileName="certificate-register"
      columnVisibility={{ studentId: false, batch: false }}
      filters={[
        {
          columnId: "status",
          title: "Statuses",
          options: Object.keys(certificateTone),
        },
        { columnId: "template", title: "Types", options: templates },
      ]}
    />
  )
}

/** Cancel (with reason) or re-issue under a new number; the old one shows as replaced. */
export function CertificateActions({
  number,
  initial,
  nextNumber,
}: {
  number: string
  initial: CertificateStatus
  nextNumber: string
}) {
  const [status, setStatus] = useState(initial)
  const [mode, setMode] = useState<"cancel" | "reissue" | null>(null)
  const [reason, setReason] = useState("")

  function confirm() {
    if (mode === "cancel") {
      setStatus("Cancelled")
      toast.success(`${number} cancelled`, {
        description: "The verify page now shows it as cancelled. (Demo)",
      })
    } else {
      setStatus("Replaced")
      toast.success(`Re-issued as ${nextNumber}`, {
        description: `${number} now points to the new certificate on the verify page. (Demo)`,
      })
    }
    setMode(null)
    setReason("")
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={status} tone={certificateTone[status]} />
      <Button
        variant="outline"
        nativeButton={false}
        render={<Link href={`/verify/${number}`} target="_blank" />}
      >
        <ExternalLink /> Verify page
      </Button>
      {status === "Valid" && (
        <>
          <Button variant="outline" onClick={() => setMode("reissue")}>
            <RefreshCw /> Re-issue
          </Button>
          <Button variant="destructive" onClick={() => setMode("cancel")}>
            <Ban /> Cancel
          </Button>
        </>
      )}
      <Dialog open={!!mode} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === "cancel" ? `Cancel ${number}` : `Re-issue ${number}`}
            </DialogTitle>
            <DialogDescription>
              {mode === "cancel"
                ? "The certificate stays in the register and shows as cancelled when scanned."
                : `A corrected copy gets number ${nextNumber}; this one is marked replaced.`}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="cert-reason">Reason</FieldLabel>
            <Textarea
              id="cert-reason"
              rows={3}
              placeholder={
                mode === "cancel"
                  ? "e.g. Issued in error"
                  : "e.g. Name spelling corrected"
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMode(null)}>
              Back
            </Button>
            <Button
              variant={mode === "cancel" ? "destructive" : "default"}
              disabled={reason.trim().length < 5}
              onClick={confirm}
            >
              {mode === "cancel" ? "Cancel certificate" : "Re-issue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
