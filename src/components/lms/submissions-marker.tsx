"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Download, Save, TableProperties } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { AiBadge } from "@/components/ai/ai-badge"
import { FeedbackDraftButton } from "@/components/ai/feedback-draft-button"
import { RubricMarkerDialog } from "@/components/lms/rubric-marker-dialog"
import type { Rubric, Submission } from "@/lib/lms-rules"
import { formatDate } from "@/lib/time"
import { markSubmission } from "@/server/modules/lms/actions"

type Row = Submission & {
  draftMarks: string
  draftFeedback: string
  /** Rubric levels behind draftMarks, until the marks are typed over. */
  picks?: Record<string, number>
}

export function SubmissionsMarker({
  submissions,
  maxMarks,
  assignmentTitle = "this assignment",
  canMark,
  linkStudents,
  rubric,
  latePercent = 0,
  lockedNote = "Marking is switched off for your account",
}: {
  submissions: Submission[]
  maxMarks: number
  assignmentTitle?: string
  /** Trainer switch "Enter and edit marks". */
  canMark: boolean
  linkStudents?: boolean
  rubric?: Rubric
  /** Percent off late work's marks (0 when none). */
  latePercent?: number
  /** Shown on handed-in work that cannot be marked here. */
  lockedNote?: string
}) {
  const [rubricFor, setRubricFor] = useState<string | null>(null)
  /** Rows whose feedback box holds an AI draft the trainer hasn't changed yet. */
  const [aiDrafted, setAiDrafted] = useState<string[]>([])
  const router = useRouter()
  const [saving, startTransition] = useTransition()
  const penaltyOf = (r: Submission) => (r.late ? latePercent : 0)
  const [rows, setRows] = useState<Row[]>(
    submissions.map((s) => ({
      ...s,
      // Stored marks are after any late penalty; re-marking starts afresh
      // so the penalty is not taken twice.
      draftMarks: penaltyOf(s) ? "" : (s.marks?.toString() ?? ""),
      draftFeedback: s.feedback ?? "",
    })),
  )

  function update(id: string, patch: Partial<Row>) {
    setRows((r) => r.map((x) => (x.studentId === id ? { ...x, ...patch } : x)))
  }

  function save(row: Row) {
    startTransition(async () => {
      const result = await markSubmission({
        submissionId: row.id,
        ...(row.picks
          ? { rubricPicks: row.picks }
          : { marks: Number(row.draftMarks) }),
        feedback: row.draftFeedback,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      const { marks, penalty } = result.data
      update(row.studentId, {
        status: "Marked",
        marks,
        feedback: row.draftFeedback,
        draftMarks: penalty ? "" : String(marks),
      })
      toast.success(`Marked ${row.name}: ${marks}/${maxMarks}`, {
        description: penalty
          ? `${penalty}% taken off for lateness. The student can see the marks and feedback.`
          : "The student can see the marks and feedback.",
      })
      router.refresh()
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
            const editable = canMark && !!r.id
            return (
              <li
                key={r.studentId}
                className="grid gap-3 p-4 lg:grid-cols-[220px_160px_1fr] lg:items-start"
              >
                <div>
                  <PersonCell
                    name={r.name}
                    sub={r.studentNo}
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
                    {penaltyOf(r) > 0 && (
                      <StatusBadge
                        status={`−${penaltyOf(r)}% late`}
                        tone="warning"
                      />
                    )}
                  </div>
                </div>
                <div>
                  {r.file ? (
                    <div className="grid gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="max-w-full"
                        render={<a href={`/api/files/${r.file}`} />}
                        nativeButton={false}
                      >
                        <Download /> <span className="truncate">File</span>
                      </Button>
                    </div>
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
                        placeholder={
                          r.status === "Marked" ? String(r.marks) : undefined
                        }
                        onChange={(e) =>
                          update(r.studentId, {
                            draftMarks: e.target.value.replace(/\D/g, ""),
                            picks: undefined,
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
                      onChange={(e) => {
                        update(r.studentId, { draftFeedback: e.target.value })
                        setAiDrafted((ids) =>
                          ids.filter((id) => id !== r.studentId),
                        )
                      }}
                      className="h-8"
                    />
                    <Button
                      size="sm"
                      disabled={!valid || saving}
                      onClick={() => save(r)}
                    >
                      <Save /> {r.status === "Marked" ? "Update" : "Save"}
                    </Button>
                    <div className="flex flex-wrap gap-1 sm:col-span-3">
                      <FeedbackDraftButton
                        student={r.name}
                        assignment={assignmentTitle}
                        score={r.draftMarks === "" ? undefined : value}
                        max={maxMarks}
                        onDraft={(text) => {
                          update(r.studentId, { draftFeedback: text })
                          setAiDrafted((ids) => [...ids, r.studentId])
                        }}
                      />
                      {aiDrafted.includes(r.studentId) && (
                        <AiBadge className="self-center" />
                      )}
                      {rubric && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRubricFor(r.studentId)}
                        >
                          <TableProperties /> Mark with rubric
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {r.status === "Marked"
                      ? `${r.marks}/${maxMarks}${r.feedback ? ` · ${r.feedback}` : ""}`
                      : r.status === "Not submitted"
                        ? "Waiting for submission"
                        : lockedNote}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
      {rubric && (
        <RubricMarkerDialog
          key={rubricFor ?? "none"}
          rubric={rubric}
          studentName={rows.find((x) => x.studentId === rubricFor)?.name ?? ""}
          maxMarks={maxMarks}
          open={rubricFor !== null}
          onClose={() => setRubricFor(null)}
          onApply={(marks, picks) => {
            if (rubricFor)
              update(rubricFor, { draftMarks: String(marks), picks })
            setRubricFor(null)
          }}
        />
      )}
    </Card>
  )
}
