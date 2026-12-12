"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { ClipboardCheck, Plus } from "lucide-react"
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
import { saveExternal, setExternalStatus } from "@/server/modules/exams/actions"

const bodies = Object.keys(externalCatalogue) as ExternalBody[]
const statuses = Object.keys(externalTone) as ExternalStatus[]
const WALK_IN = "__walk_in__"

export function ExternalExams({
  rows,
  students,
  canEdit,
}: {
  rows: ExternalExam[]
  students: { id: string; name: string; studentNo: string }[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const homeCurrency = useTenant().settings.currency
  const [adding, setAdding] = useState(false)
  const [updating, setUpdating] = useState<ExternalExam | null>(null)
  const [d, setD] = useState({
    studentId: students[0]?.id ?? WALK_IN,
    candidate: "",
    body: "IELTS" as ExternalBody,
    exam: externalCatalogue.IELTS[0]!,
    testDate: "",
    centre: "",
    fee: "",
  })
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
        canEdit &&
        row.original.status !== "Cancelled" &&
        row.original.status !== "Result received" && (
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
                result: "",
              })
            }}
          >
            <ClipboardCheck /> Update
          </Button>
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
      : students.find((s) => s.id === d.studentId)!.name
    start(async () => {
      const r = await saveExternal({
        studentId: walkIn ? undefined : d.studentId,
        candidateName: walkIn ? d.candidate : undefined,
        body: d.body,
        exam: d.exam,
        testDate: d.testDate,
        centre: d.centre,
        fee: Number(d.fee),
        currency: homeCurrency,
      })
      if (!r.ok) return void toast.error(r.error)
      toast.success(`${name} registered for ${d.exam}`)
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
          <Button onClick={() => setAdding(true)}>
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
            <DialogTitle>Register candidate</DialogTitle>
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
                  ...students.map((s) => ({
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
                  {students.map((s) => (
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
                min={campusToday()}
                value={d.testDate}
                onChange={(e) => setD({ ...d, testDate: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ext-fee">Fee ({homeCurrency})</FieldLabel>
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
              Register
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
