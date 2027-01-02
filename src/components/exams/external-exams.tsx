"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { ClipboardCheck, Pencil, Plus } from "lucide-react"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { externalTone } from "@/components/exams/exam-ui"
import type {
  ExternalBody,
  ExternalExam,
  ExternalStatus,
} from "@/lib/exam-rules"
import { externalCatalogue } from "@/lib/exam-rules"
import { formatMoney } from "@/lib/format"
import { campusToday, formatDate } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"
import { EmptyState } from "@/components/shared/empty-state"
import { DeleteButton } from "@/components/shared/delete-button"
import {
  deleteExternal,
  saveExternal,
  setExternalStatus,
} from "@/server/modules/exams/actions"

const bodies = Object.keys(externalCatalogue) as ExternalBody[]
const statuses = Object.keys(externalTone) as ExternalStatus[]
const WALK_IN = "__walk_in__"

export function ExternalExams({
  rows,
  students,
  canEdit,
  canDelete,
}: {
  rows: ExternalExam[]
  students: { id: string; name: string; studentNo: string }[]
  canEdit: boolean
  canDelete: boolean
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const homeCurrency = useTenant().settings.currency
  const [adding, setAdding] = useState(false)
  const [updating, setUpdating] = useState<ExternalExam | null>(null)
  const blank = {
    id: undefined as string | undefined,
    studentId: students[0]?.id ?? WALK_IN,
    candidate: "",
    body: "IELTS" as ExternalBody,
    exam: externalCatalogue.IELTS[0]!,
    testDate: "",
    centre: "",
    bookingRef: "",
    fee: "",
    currency: homeCurrency,
  }
  const [d, setD] = useState(blank)
  // A student who has left since is not in the list, but keeps the record.
  const choices =
    d.id &&
    d.studentId !== WALK_IN &&
    !students.some((s) => s.id === d.studentId)
      ? [
          ...students,
          {
            id: d.studentId,
            name: d.candidate,
            studentNo: "no longer active",
          },
        ]
      : students
  const [u, setU] = useState({
    status: "Booked" as ExternalStatus,
    bookingRef: "",
    result: "",
  })

  const columns: ColumnDef<ExternalExam>[] = [
    {
      accessorKey: "candidate",
      header: ({ column }) => (
        <SortableHeader column={column} title="Candidate" />
      ),
      meta: { label: "Candidate" },
      cell: ({ row }) => (
        <PersonCell
          name={row.original.candidate}
          sub={row.original.studentNo ?? "Walk-in candidate"}
          href={
            row.original.studentId
              ? `/admin/students/${row.original.studentId}`
              : undefined
          }
        />
      ),
    },
    { accessorKey: "body", header: "Body", filterFn: "equalsString" },
    {
      accessorKey: "exam",
      header: "Exam",
      cell: ({ row }) => (
        <div className="leading-tight">
          <p className="font-medium">{row.original.exam}</p>
          <p className="text-xs text-muted-foreground">{row.original.centre}</p>
        </div>
      ),
    },
    {
      accessorKey: "testDate",
      header: ({ column }) => (
        <SortableHeader column={column} title="Test date" />
      ),
      meta: { label: "Test date" },
      cell: ({ row }) =>
        row.original.testDate ? (
          <div className="leading-tight whitespace-nowrap">
            <p>{formatDate(row.original.testDate)}</p>
            {row.original.bookingRef && (
              <p className="font-mono text-xs text-muted-foreground">
                {row.original.bookingRef}
              </p>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">Not booked</span>
        ),
    },
    {
      accessorKey: "fee",
      header: "Fee",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatMoney(row.original.fee, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: "result",
      header: "Result",
      cell: ({ getValue }) => getValue<string>() ?? "—",
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => (
        <StatusBadge
          status={getValue<string>()}
          tone={externalTone[getValue<ExternalStatus>()]}
        />
      ),
    },
    {
      id: "update",
      header: "",
      cell: ({ row }) =>
        canEdit && (
          <div className="flex justify-end gap-1">
            {row.original.status !== "Cancelled" && (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${row.original.candidate}`}
                  onClick={() => {
                    const e = row.original
                    setD({
                      id: e.id,
                      studentId: e.studentId ?? WALK_IN,
                      candidate: e.candidate,
                      body: e.body,
                      exam: e.exam,
                      testDate: e.testDate ?? "",
                      centre: e.centre,
                      bookingRef: e.bookingRef ?? "",
                      fee: String(e.fee),
                      currency: e.currency,
                    })
                    setAdding(true)
                  }}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setUpdating(row.original)
                    setU({
                      status:
                        row.original.status === "Registered"
                          ? "Booked"
                          : row.original.status === "Booked"
                            ? "Sat"
                            : "Result received",
                      bookingRef: row.original.bookingRef ?? "",
                      result: row.original.result ?? "",
                    })
                  }}
                >
                  <ClipboardCheck />{" "}
                  {row.original.status === "Result received"
                    ? "Correct result"
                    : "Update"}
                </Button>
              </>
            )}
            {canDelete && (
              <DeleteButton
                what="registration"
                name={`${row.original.exam}, ${row.original.candidate}`}
                size="icon"
                note="This can't be undone. To keep the record, set its status to Cancelled instead."
                remove={deleteExternal.bind(null, { id: row.original.id })}
              />
            )}
          </div>
        ),
    },
  ]

  const walkIn = d.studentId === WALK_IN
  const valid =
    (!walkIn || d.candidate.trim().length > 2) &&
    d.fee !== "" &&
    d.centre.trim().length > 2

  function add() {
    const name = walkIn
      ? d.candidate.trim()
      : choices.find((s) => s.id === d.studentId)!.name
    start(async () => {
      const r = await saveExternal({
        id: d.id,
        studentId: walkIn ? undefined : d.studentId,
        candidateName: walkIn ? d.candidate : undefined,
        body: d.body,
        exam: d.exam,
        testDate: d.testDate,
        centre: d.centre,
        bookingRef: d.bookingRef,
        fee: Number(d.fee),
        currency: d.currency,
      })
      if (!r.ok) return void toast.error(r.error)
      toast.success(
        d.id
          ? `${name}'s registration changed`
          : `${name} registered for ${d.exam}`,
      )
      setAdding(false)
      router.refresh()
    })
  }

  function saveUpdate() {
    if (!updating) return
    const who = updating.candidate
    start(async () => {
      const r = await setExternalStatus({
        id: updating.id,
        status: u.status,
        bookingRef: u.bookingRef,
        result: u.result,
      })
      if (!r.ok) return void toast.error(r.error)
      toast.success(`${who}: ${u.status.toLowerCase()}`)
      setUpdating(null)
      router.refresh()
    })
  }

  return (
    <>
      {canEdit && (
        <div className="mb-3 flex justify-end">
          <Button
            onClick={() => {
              setD(blank)
              setAdding(true)
            }}
          >
            <Plus /> Register candidate
          </Button>
        </div>
      )}
      {rows.length ? (
        <DataTable
          columns={columns}
          data={rows}
          searchPlaceholder="Search candidate, exam, centre, booking…"
          exportFileName="external-exams"
          filters={[
            { columnId: "body", title: "Bodies", options: bodies },
            { columnId: "status", title: "Statuses", options: statuses },
          ]}
        />
      ) : (
        <EmptyState
          title="No external candidates yet"
          description="Register IELTS, Cambridge, Goethe or PMI candidates here."
        />
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {d.id ? "Change registration" : "Register candidate"}
            </DialogTitle>
            <DialogDescription>
              For IELTS, Cambridge, Goethe and PMI exams booked through the
              institute.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ext-student">Candidate</FieldLabel>
              <Select
                value={d.studentId}
                items={[
                  ...choices.map((s) => ({
                    value: s.id,
                    label: `${s.name} · ${s.studentNo}`,
                  })),
                  { value: WALK_IN, label: "Walk-in (not a student)" },
                ]}
                onValueChange={(v) => v && setD({ ...d, studentId: v })}
              >
                <SelectTrigger id="ext-student" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {choices.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} · {s.studentNo}
                    </SelectItem>
                  ))}
                  <SelectItem value={WALK_IN}>
                    Walk-in (not a student)
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
            {walkIn && (
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="ext-name">
                  Full name (as on passport)
                </FieldLabel>
                <Input
                  id="ext-name"
                  value={d.candidate}
                  onChange={(e) => setD({ ...d, candidate: e.target.value })}
                />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="ext-body">Awarding body</FieldLabel>
              <Select
                value={d.body}
                items={bodies.map((b) => ({ value: b, label: b }))}
                onValueChange={(v) =>
                  v &&
                  setD({
                    ...d,
                    body: v as ExternalBody,
                    exam: externalCatalogue[v as ExternalBody][0]!,
                  })
                }
              >
                <SelectTrigger id="ext-body" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bodies.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ext-exam">Exam</FieldLabel>
              <Select
                value={d.exam}
                items={externalCatalogue[d.body].map((x) => ({
                  value: x,
                  label: x,
                }))}
                onValueChange={(v) => v && setD({ ...d, exam: v })}
              >
                <SelectTrigger id="ext-exam" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {externalCatalogue[d.body].map((x) => (
                    <SelectItem key={x} value={x}>
                      {x}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ext-date">Test date (optional)</FieldLabel>
              <Input
                id="ext-date"
                type="date"
                min={d.id ? undefined : campusToday()}
                value={d.testDate}
                onChange={(e) => setD({ ...d, testDate: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ext-fee">Fee ({d.currency})</FieldLabel>
              <Input
                id="ext-fee"
                inputMode="numeric"
                value={d.fee}
                onChange={(e) =>
                  setD({ ...d, fee: e.target.value.replace(/[^\d.]/g, "") })
                }
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ext-centre">Test centre</FieldLabel>
              <Input
                id="ext-centre"
                placeholder="e.g. British Council, Lahore"
                value={d.centre}
                onChange={(e) => setD({ ...d, centre: e.target.value })}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button disabled={!valid || pending} onClick={add}>
              {d.id ? "Save changes" : "Register"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!updating} onOpenChange={(o) => !o && setUpdating(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update {updating?.exam}</DialogTitle>
            <DialogDescription>{updating?.candidate}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="ext-status">Status</FieldLabel>
              <Select
                value={u.status}
                items={statuses.map((s) => ({ value: s, label: s }))}
                onValueChange={(v) =>
                  v && setU({ ...u, status: v as ExternalStatus })
                }
              >
                <SelectTrigger id="ext-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ext-ref">Booking reference</FieldLabel>
              <Input
                id="ext-ref"
                value={u.bookingRef}
                onChange={(e) => setU({ ...u, bookingRef: e.target.value })}
              />
            </Field>
            {u.status === "Result received" && (
              <Field>
                <FieldLabel htmlFor="ext-result">Result</FieldLabel>
                <Input
                  id="ext-result"
                  placeholder="e.g. Band 6.5 / Grade B / Passed"
                  value={u.result}
                  onChange={(e) => setU({ ...u, result: e.target.value })}
                />
                <FieldDescription>
                  Upload the score report on the student&apos;s documents tab.
                </FieldDescription>
              </Field>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpdating(null)}>
              Cancel
            </Button>
            <Button
              disabled={
                pending || (u.status === "Result received" && !u.result.trim())
              }
              onClick={saveUpdate}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
