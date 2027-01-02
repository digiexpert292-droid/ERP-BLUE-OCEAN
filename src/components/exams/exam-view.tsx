import Link from "next/link"
import {
  CalendarDays,
  ClipboardPen,
  DoorOpen,
  FileCheck2,
  UsersRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { PersonCell } from "@/components/shared/person-cell"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { examTone, resultTone } from "@/components/exams/documents"
import { CancelExam } from "@/components/exams/cancel-exam"
import { EditExam, type ExamFormProps } from "@/components/exams/exam-form"
import { gradeFor, sittingName, type GradeRule } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"
import type { ExamDetail } from "@/server/modules/exams/exams"

/** One exam with its candidates and marks, for the office and for trainers. */
export function ExamView({
  exam: e,
  rules,
  base,
  edit,
}: {
  exam: ExamDetail
  rules: GradeRule[]
  /** The portal's exam pages. */
  base: "/admin/exams" | "/trainer/exams"
  /** What the edit form needs; left out when the viewer may not change it. */
  edit?: ExamFormProps
}) {
  const marks = e.candidatesList
  const sheet = e.sheet
  const entered = marks.filter((m) => m.marks !== null || m.absent)
  const sat = marks.filter((m) => m.marks !== null)
  const pct = (m: number) => Math.round((m / e.maxMarks) * 100)
  const avg = sat.length
    ? Math.round(sat.reduce((n, m) => n + pct(m.marks!), 0) / sat.length)
    : null

  // Results sent for approval fix the exam; until then it can still change.
  const open =
    e.status !== "Cancelled" &&
    (!sheet || sheet.status === "Draft" || sheet.status === "Returned")
  const canMark =
    e.ownBatch && e.status !== "Scheduled" && e.status !== "Cancelled"

  return (
    <>
      <ProfileHeader
        backHref={base}
        backLabel="Exam schedule"
        icon={ClipboardPen}
        title={`Unit ${e.unitNo}: ${sittingName(e)}`}
        subtitle={`${e.batch} · ${e.course}`}
        badges={<StatusBadge status={e.status} tone={examTone[e.status]} />}
        meta={[
          {
            icon: CalendarDays,
            label: `${formatDate(e.date, { weekday: "long", day: "numeric", month: "long" })} · ${e.start}–${e.end}`,
          },
          { icon: DoorOpen, label: e.room },
          { icon: UsersRound, label: `${marks.length} candidates` },
        ]}
        actions={
          <>
            {sheet && e.ownBatch && (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={`${base}/results/${sheet.id}`} />}
              >
                <FileCheck2 /> Result sheet
              </Button>
            )}
            {edit && open && (
              <>
                <EditExam {...edit} exam={e} marksIn={entered.length > 0} />
                <CancelExam id={e.id} />
              </>
            )}
            {canMark && (
              <Button
                nativeButton={false}
                render={<Link href={`${base}/marks?exam=${e.id}`} />}
              >
                <ClipboardPen /> Enter marks
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="gap-0 py-0 lg:col-span-2">
          <div className="border-b p-4">
            <h2 className="font-semibold">
              {e.status === "Scheduled" ? "Candidates" : "Marks"}
            </h2>
          </div>
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-12">Seat</TableHead>
                <TableHead>Student</TableHead>
                {e.status !== "Scheduled" && (
                  <>
                    <TableHead className="text-right">Marks</TableHead>
                    <TableHead>Exam grade</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {marks.map((m, i) => {
                const s = { id: m.studentId, name: m.name, no: m.studentNo }
                return (
                  <TableRow key={m.studentId}>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </TableCell>
                    <TableCell>
                      <PersonCell
                        name={s.name}
                        sub={s.no}
                        href={
                          base === "/admin/exams"
                            ? `/admin/students/${s.id}`
                            : undefined
                        }
                      />
                    </TableCell>
                    {e.status !== "Scheduled" && (
                      <>
                        <TableCell className="text-right tabular-nums">
                          {m.absent
                            ? "Absent"
                            : m.marks !== null
                              ? `${m.marks} / ${e.maxMarks}`
                              : "—"}
                        </TableCell>
                        <TableCell>
                          {m.marks !== null ? (
                            gradeFor(pct(m.marks), rules).grade
                          ) : (
                            <span className="text-muted-foreground">
                              {m.absent ? "—" : "Not entered"}
                            </span>
                          )}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
        <div className="grid content-start gap-6">
          <Card>
            <CardContent>
              <SectionTitle title="Details" />
              <InfoList
                columns={1}
                items={[
                  { label: "Type", value: e.type },
                  { label: "Maximum marks", value: e.maxMarks },
                  {
                    label: "Weight in unit result",
                    value: `${e.weight}% exam · ${100 - e.weight}% coursework`,
                  },
                  { label: "Invigilators", value: e.invigilators.join(", ") },
                  {
                    label: "Marks entered",
                    value: `${entered.length} of ${marks.length}`,
                  },
                  {
                    label: "Average",
                    value: avg !== null ? `${avg}%` : "—",
                  },
                  {
                    label: "Result sheet",
                    value: sheet ? (
                      <StatusBadge
                        status={sheet.status}
                        tone={resultTone[sheet.status]}
                      />
                    ) : (
                      "After the exam"
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
