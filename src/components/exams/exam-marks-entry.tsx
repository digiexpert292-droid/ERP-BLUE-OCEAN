"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Lock, Save, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone, resultTone } from "@/components/exams/exam-ui"
import type { ResultStatus } from "@/lib/exam-rules"
import type { MarksEntry, MarksSheet } from "@/server/modules/exams/marks"
import { saveExamMarks, sendResults } from "@/server/modules/exams/actions"
import { finalScore, gradeFor } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"

const editable: ResultStatus[] = ["Draft", "Returned"]

export function ExamMarksEntry({
  sheets,
  rules,
  canEnter,
  approvesOwn,
  base = "/admin/exams",
}: MarksEntry & {
  /** The portal's exam pages. */
  base?: string
}) {
  const params = useSearchParams()
  const router = useRouter()
  const [busy, start] = useTransition()
  const [examId, setExamId] = useState(
    sheets.find((s) => s.examId === params.get("exam"))?.examId ??
      sheets.find((s) => editable.includes(s.sheetStatus))?.examId ??
      sheets[0]?.examId ??
      "",
  )
  const [state, setState] = useState(() =>
    Object.fromEntries(sheets.map((s) => [s.examId, s])),
  )
  /** What is being typed, so "7." can become "7.5". */
  const [typing, setTyping] = useState({ key: "", text: "" })
  const sheet = state[examId]
  if (!sheet)
    return (
      <EmptyState
        title="No exams to mark yet"
        description="Exams appear here on their exam day."
      />
    )
  const locked = !canEnter || !editable.includes(sheet.sheetStatus)
  const missing = sheet.rows.filter((r) => r.marks === null && !r.absent)
  const invalid = sheet.rows.some(
    (r) => r.marks !== null && (r.marks < 0 || r.marks > sheet.maxMarks),
  )

  function update(
    studentId: string,
    patch: Partial<MarksSheet["rows"][number]>,
  ) {
    setState((all) => ({
      ...all,
      [examId]: {
        ...sheet,
        rows: sheet.rows.map((r) =>
          r.studentId === studentId ? { ...r, ...patch } : r,
        ),
      },
    }))
  }

  const payload = () => ({
    examId,
    rows: sheet.rows.map((r) => ({
      studentId: r.studentId,
      marks: r.absent ? null : r.marks,
      absent: r.absent,
    })),
  })

  function saveDraft() {
    start(async () => {
      const r = await saveExamMarks(payload())
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success("Draft saved")
      router.refresh()
    })
  }

  function submit() {
    start(async () => {
      const r = await sendResults(payload())
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      setState((all) => ({
        ...all,
        [examId]: { ...sheet, sheetStatus: r.data.status },
      }))
      toast.success(
        approvesOwn
          ? "Results approved"
          : "Sent to the coordinator for approval",
        {
          description: approvesOwn
            ? `${sheet.label} — publish from Results when ready.`
            : `${sheet.label} — marks are locked until approved or returned.`,
        },
      )
      router.refresh()
    })
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select
          value={examId}
          items={sheets.map((s) => ({ value: s.examId, label: s.label }))}
          onValueChange={(v) => v && setExamId(v)}
        >
          <SelectTrigger className="w-full sm:w-[420px]" aria-label="Exam">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sheets.map((s) => (
              <SelectItem key={s.examId} value={s.examId}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <StatusBadge
          status={sheet.sheetStatus}
          tone={resultTone[sheet.sheetStatus]}
        />
        <Link
          href={`${base}/${examId}`}
          className="text-sm text-ocean-600 hover:underline dark:text-wave-400"
        >
          Exam details
        </Link>
        {sheet.sheetId && (
          <Link
            href={`${base}/results/${sheet.sheetId}`}
            className="text-sm text-ocean-600 hover:underline dark:text-wave-400"
          >
            Result sheet
          </Link>
        )}
      </div>

      {sheet.returnNote && sheet.sheetStatus === "Returned" && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          Returned by the coordinator: {sheet.returnNote}
        </p>
      )}
      {!sheet.courseworkReady && (
        <p className="mb-4 rounded-lg bg-warning/10 p-3 text-sm text-warning">
          Coursework for this unit is not approved yet. Marks can be saved, but
          results can be sent only after the unit marks are approved.
        </p>
      )}
      {!canEnter && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          <Lock className="size-4" /> You can read these marks. Entering them is
          switched off for you; ask the office.
        </p>
      )}
      {locked && canEnter && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          <Lock className="size-4" /> Marks are locked (
          {sheet.sheetStatus.toLowerCase()}). The coordinator can return the
          sheet for changes.
        </p>
      )}

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4 text-sm">
          <p className="text-muted-foreground">
            Exam on {formatDate(sheet.date)} · out of {sheet.maxMarks} · unit
            result = {100 - sheet.weight}% coursework + {sheet.weight}% exam
          </p>
          {!locked && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={busy || invalid}
                onClick={saveDraft}
              >
                <Save /> Save draft
              </Button>
              <Button
                size="sm"
                disabled={
                  busy ||
                  missing.length > 0 ||
                  invalid ||
                  !sheet.courseworkReady
                }
                onClick={submit}
              >
                <Send />{" "}
                {approvesOwn ? "Send and approve" : "Send for approval"}
              </Button>
            </div>
          )}
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead className="text-right">Coursework</TableHead>
              <TableHead className="w-28">Exam marks</TableHead>
              <TableHead>Absent</TableHead>
              <TableHead className="text-right">Unit result</TableHead>
              <TableHead>Grade</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sheet.rows.map((r) => {
              const pct =
                r.marks !== null
                  ? Math.round((r.marks / sheet.maxMarks) * 100)
                  : null
              const ready = r.marks !== null || r.absent
              const final =
                ready && r.coursework !== null
                  ? finalScore(r.coursework, pct, sheet.weight)
                  : null
              const g = final !== null ? gradeFor(final, rules) : null
              return (
                <TableRow key={r.studentId}>
                  <TableCell>
                    <PersonCell name={r.name} sub={r.studentNo} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.coursework !== null ? `${r.coursework}%` : "—"}
                  </TableCell>
                  <TableCell>
                    <Input
                      inputMode="numeric"
                      aria-label={`Exam marks for ${r.name}`}
                      className="h-8 w-20"
                      disabled={locked || r.absent}
                      value={
                        typing.key === `${examId}:${r.studentId}`
                          ? typing.text
                          : (r.marks ?? "")
                      }
                      onBlur={() => setTyping({ key: "", text: "" })}
                      aria-invalid={
                        r.marks !== null && r.marks > sheet.maxMarks
                          ? true
                          : undefined
                      }
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^\d.]/g, "")
                        if (!/^\d*\.?\d{0,2}$/.test(v)) return
                        setTyping({ key: `${examId}:${r.studentId}`, text: v })
                        update(r.studentId, {
                          marks: v === "" || v === "." ? null : Number(v),
                        })
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Checkbox
                      checked={r.absent}
                      disabled={locked}
                      aria-label={`${r.name} absent`}
                      onCheckedChange={(c) =>
                        update(r.studentId, {
                          absent: !!c,
                          marks: c ? null : r.marks,
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {final !== null ? `${final}%` : "—"}
                  </TableCell>
                  <TableCell>
                    {g ? (
                      <StatusBadge status={g.grade} tone={gradeTone[g.grade]} />
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        {!locked && missing.length > 0 && (
          <p className="border-t p-3 text-xs text-muted-foreground">
            {missing.length} student{missing.length === 1 ? "" : "s"} still need
            marks or “absent” before sending for approval.
          </p>
        )}
      </Card>
    </>
  )
}
