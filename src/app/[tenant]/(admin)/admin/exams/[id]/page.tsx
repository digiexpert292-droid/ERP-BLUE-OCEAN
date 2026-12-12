import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { PersonCell } from "@/components/shared/person-cell"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { examTone, resultTone } from "@/components/exams/documents"
import { CancelExam } from "@/components/exams/cancel-exam"
import { gradeFor } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { examDetail } from "@/server/modules/exams/exams"
import { gradeRulesFor } from "@/server/modules/exams/grades"

export const metadata: Metadata = { title: "Exam" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  const e = await examDetail(ctx, id)
  if (!e) notFound()
  const rules = await gradeRulesFor(ctx.db)
  const marks = e.candidatesList
  const sheet = e.sheet
  const entered = marks.filter((m) => m.marks !== null || m.absent)
  const sat = marks.filter((m) => m.marks !== null)
  const pct = (m: number) => Math.round((m / e.maxMarks) * 100)
  const avg = sat.length
    ? Math.round(sat.reduce((n, m) => n + pct(m.marks!), 0) / sat.length)
    : null

  return (
    <>
      <ProfileHeader
        backHref="/admin/exams"
        backLabel="Exam schedule"
        icon={ClipboardPen}
        title={`Unit ${e.unitNo}: ${e.unit}`}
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
            {sheet && (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={`/admin/exams/results/${sheet.id}`} />}
              >
                <FileCheck2 /> Result sheet
              </Button>
            )}
            {e.canEdit && e.status !== "Cancelled" && !sheet && (
              <CancelExam id={e.id} />
            )}
            {e.status !== "Scheduled" && e.status !== "Cancelled" && (
              <Button
                nativeButton={false}
                render={<Link href={`/admin/exams/marks?exam=${e.id}`} />}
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
                        href={`/admin/students/${s.id}`}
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

export default function ExamPage({
  params,
}: PageProps<"/[tenant]/admin/exams/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
