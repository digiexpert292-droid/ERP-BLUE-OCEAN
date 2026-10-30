"use client"

import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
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
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone, resultTone } from "@/components/exams/exam-ui"
import type { ResultStatus } from "@/lib/mock/exams"
import { finalScore, gradeFor } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"

export type MarksSheet = {
  examId: string
  label: string
  date: string
  maxMarks: number
  weight: number
  sheetStatus: ResultStatus
  returnNote?: string
  rows: {
    studentId: string
    name: string
    coursework: number
    marks: number | null
    absent: boolean
  }[]
}

const editable: ResultStatus[] = ["Draft", "Returned"]

export function ExamMarksEntry({ sheets }: { sheets: MarksSheet[] }) {
  const params = useSearchParams()
  const [examId, setExamId] = useState(
    sheets.find((s) => s.examId === params.get("exam"))?.examId ??
      sheets.find((s) => editable.includes(s.sheetStatus))?.examId ??
      sheets[0]!.examId,
  )
  const [state, setState] = useState(() =>
    Object.fromEntries(sheets.map((s) => [s.examId, s])),
  )
  const sheet = state[examId]!
  const locked = !editable.includes(sheet.sheetStatus)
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

  function submit() {
    setState((all) => ({
      ...all,
      [examId]: { ...sheet, sheetStatus: "Pending approval" },
    }))
    toast.success("Sent to the coordinator for approval", {
      description: `${sheet.label} — marks are locked until approved or returned. (Demo)`,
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
          href={`/admin/exams/${examId}`}
          className="text-sm text-ocean-600 hover:underline dark:text-wave-400"
        >
          Exam details
        </Link>
      </div>

      {sheet.returnNote && sheet.sheetStatus === "Returned" && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          Returned by the coordinator: {sheet.returnNote}
        </p>
      )}
      {locked && (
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
                onClick={() => toast.success("Draft saved")}
              >
                <Save /> Save draft
              </Button>
              <Button
                size="sm"
                disabled={missing.length > 0 || invalid}
                onClick={submit}
              >
                <Send /> Send for approval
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
              const final = ready
                ? finalScore(r.coursework, pct, sheet.weight)
                : null
              const g = final !== null ? gradeFor(final) : null
              return (
                <TableRow key={r.studentId}>
                  <TableCell>
                    <PersonCell name={r.name} sub={r.studentId} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.coursework}%
                  </TableCell>
                  <TableCell>
                    <Input
                      inputMode="numeric"
                      aria-label={`Exam marks for ${r.name}`}
                      className="h-8 w-20"
                      disabled={locked || r.absent}
                      value={r.marks ?? ""}
                      aria-invalid={
                        r.marks !== null && r.marks > sheet.maxMarks
                          ? true
                          : undefined
                      }
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, "")
                        update(r.studentId, {
                          marks: v === "" ? null : Number(v),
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
