"use client"

import { useState } from "react"
import { Download, Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Submission } from "@/lib/mock/lms"
import { formatDate } from "@/lib/time"

type Row = Submission & { draftMarks: string; draftFeedback: string }

export function SubmissionsMarker({
  submissions,
  maxMarks,
  canMark,
  linkStudents,
}: {
  submissions: Submission[]
  maxMarks: number
  /** Trainer switch "Enter and edit marks". */
  canMark: boolean
  linkStudents?: boolean
}) {
  const [rows, setRows] = useState<Row[]>(
    submissions.map((s) => ({
      ...s,
      draftMarks: s.marks?.toString() ?? "",
      draftFeedback: s.feedback ?? "",
    })),
  )

  function update(id: string, patch: Partial<Row>) {
    setRows((r) => r.map((x) => (x.studentId === id ? { ...x, ...patch } : x)))
  }

  function save(row: Row) {
    const marks = Number(row.draftMarks)
    update(row.studentId, {
      status: "Marked",
      marks,
      feedback: row.draftFeedback,
    })
    toast.success(`Marked ${row.name}: ${marks}/${maxMarks}`, {
      description: "Feedback is visible to the student. (Demo)",
    })
  }

  const counts = {
    submitted: rows.filter((r) => r.status !== "Not submitted").length,
    marked: rows.filter((r) => r.status === "Marked").length,
    late: rows.filter((r) => r.status === "Late").length,
  }

  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-0">
        <div className="flex flex-wrap gap-4 border-b p-4 text-sm">
          <span>
            <span className="font-semibold tabular-nums">
              {counts.submitted}
            </span>
            /{rows.length} submitted
          </span>
          <span>
            <span className="font-semibold tabular-nums">{counts.marked}</span>{" "}
            marked
          </span>
          <span className="text-warning">
            <span className="font-semibold tabular-nums">{counts.late}</span>{" "}
            late
          </span>
        </div>
        <ul className="divide-y">
          {rows.map((r) => {
            const value = Number(r.draftMarks)
            const valid = r.draftMarks !== "" && value >= 0 && value <= maxMarks
            const editable = canMark && r.status !== "Not submitted"
            return (
              <li
                key={r.studentId}
                className="grid gap-3 p-4 lg:grid-cols-[220px_160px_1fr] lg:items-start"
              >
                <div>
                  <PersonCell
                    name={r.name}
                    sub={r.studentId}
                    href={
                      linkStudents
                        ? `/admin/students/${r.studentId}`
                        : undefined
                    }
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <StatusBadge
                      status={r.status}
                      tone={
                        r.status === "Late"
                          ? "warning"
                          : r.status === "Not submitted"
                            ? "neutral"
                            : r.status === "Marked"
                              ? "success"
                              : "info"
                      }
                    />
                    {r.submittedOn && (
                      <span className="text-xs text-muted-foreground">
                        {formatDate(r.submittedOn, {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  {r.file ? (
                    <Button variant="outline" size="sm" className="max-w-full">
                      <Download /> <span className="truncate">PDF</span>
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      No file
                    </span>
                  )}
                </div>
                {editable ? (
                  <div className="grid gap-2 sm:grid-cols-[110px_1fr_auto] sm:items-start">
                    <div className="flex items-center gap-1">
                      <Input
                        inputMode="numeric"
                        aria-label={`Marks for ${r.name}`}
                        aria-invalid={r.draftMarks !== "" && !valid}
                        value={r.draftMarks}
                        onChange={(e) =>
                          update(r.studentId, {
                            draftMarks: e.target.value.replace(/\D/g, ""),
                          })
                        }
                        className="h-8 w-16 text-right tabular-nums"
                      />
                      <span className="text-xs text-muted-foreground">
                        /{maxMarks}
                      </span>
                    </div>
                    <Input
                      aria-label={`Feedback for ${r.name}`}
                      placeholder="Feedback for the student"
                      value={r.draftFeedback}
                      onChange={(e) =>
                        update(r.studentId, { draftFeedback: e.target.value })
                      }
                      className="h-8"
                    />
                    <Button size="sm" disabled={!valid} onClick={() => save(r)}>
                      <Save /> {r.status === "Marked" ? "Update" : "Save"}
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {r.status === "Marked"
                      ? `${r.marks}/${maxMarks} · ${r.feedback}`
                      : r.status === "Not submitted"
                        ? "Waiting for submission"
                        : "Marking is switched off for your account"}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
