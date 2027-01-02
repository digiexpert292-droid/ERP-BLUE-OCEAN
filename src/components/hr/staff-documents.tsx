"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { Check, FileText, Upload, X } from "lucide-react"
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
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { DeleteButton } from "@/components/shared/delete-button"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { docTone } from "@/components/hr/hr-tones"
import { formatDate } from "@/lib/time"
import {
  decideStaffDocument,
  deleteStaffDocument,
  uploadStaffDocument,
} from "@/server/modules/hr/actions"
import type { StaffDocumentRow } from "@/server/modules/hr/home"

/** Staff and trainer documents; HR uploads, verifies or rejects, admins delete. */
export function StaffDocuments({
  rows,
  people,
  canEdit,
  canDelete,
}: {
  rows: StaffDocumentRow[]
  people: { value: string; label: string }[]
  canEdit: boolean
  canDelete: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [person, setPerson] = useState(people[0]?.value ?? "")
  const [title, setTitle] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [saving, start] = useTransition()

  function save() {
    if (!file) return
    start(async () => {
      const form = new FormData()
      form.set("person", person)
      form.set("title", title)
      form.set("file", file)
      const r = await uploadStaffDocument(form)
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(`${title} uploaded`)
      setOpen(false)
      setTitle("")
      setFile(null)
      router.refresh()
    })
  }

  function decide(row: StaffDocumentRow, status: "VERIFIED" | "REJECTED") {
    start(async () => {
      const r = await decideStaffDocument({ id: row.id, status })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(
        `${row.title} ${status === "VERIFIED" ? "verified" : "rejected"}`,
      )
      router.refresh()
    })
  }

  const columns: ColumnDef<StaffDocumentRow>[] = [
    {
      accessorKey: "personName",
      header: ({ column }) => (
        <SortableHeader column={column} title="Employee" />
      ),
      meta: { label: "Employee" },
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.personName}</p>
          <p className="text-xs text-muted-foreground">
            {row.original.personKind} · {row.original.department}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "title",
      header: "Document",
      cell: ({ row }) => (
        <a
          href={`/api/files/${row.original.fileKey}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          <FileText className="size-4 text-muted-foreground" />
          {row.original.title}
        </a>
      ),
    },
    {
      accessorKey: "uploadedOn",
      header: ({ column }) => (
        <SortableHeader column={column} title="Uploaded" />
      ),
      meta: { label: "Uploaded" },
      cell: ({ row }) => formatDate(row.original.uploadedOn),
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.status}
          tone={docTone[row.original.status]}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row: { original: d } }) => (
        <div className="flex justify-end gap-1">
          {canEdit && d.status !== "Verified" && (
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              aria-label={`Verify ${d.title} of ${d.personName}`}
              onClick={() => decide(d, "VERIFIED")}
            >
              <Check /> Verify
            </Button>
          )}
          {canEdit && d.status !== "Rejected" && (
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              aria-label={`Reject ${d.title} of ${d.personName}`}
              onClick={() => decide(d, "REJECTED")}
            >
              <X /> Reject
            </Button>
          )}
          {canDelete && (
            <DeleteButton
              what="document"
              name={`${d.title} of ${d.personName}`}
              size="icon"
              remove={() => deleteStaffDocument({ id: d.id })}
            />
          )}
        </div>
      ),
    },
  ]

  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-4">
        {canEdit && (
          <div className="mb-4 flex justify-end">
            <Button disabled={!people.length} onClick={() => setOpen(true)}>
              <Upload /> Upload document
            </Button>
          </div>
        )}
        {rows.length ? (
          <DataTable
            columns={columns}
            data={rows}
            searchPlaceholder="Search employee…"
            filters={[
              {
                columnId: "status",
                title: "Statuses",
                options: ["Pending", "Verified", "Rejected"],
              },
            ]}
            exportFileName="staff-documents"
            pageSize={15}
          />
        ) : (
          <EmptyState
            title="No staff documents yet"
            description="Upload CNIC copies, degrees and other papers for each employee."
          />
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload a document</DialogTitle>
            <DialogDescription>
              Only HR and the person it belongs to can open it.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <ChoiceField
              id="doc-person"
              label="Employee"
              value={person}
              options={people}
              onChange={setPerson}
            />
            <InputField
              id="doc-title"
              label="Document"
              placeholder="e.g. CNIC copy"
              value={title}
              maxLength={120}
              onChange={setTitle}
            />
            <Field>
              <FieldLabel htmlFor="doc-file">File</FieldLabel>
              <Input
                id="doc-file"
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving || !file || title.trim().length < 2 || !person}
              onClick={save}
            >
              {saving ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
