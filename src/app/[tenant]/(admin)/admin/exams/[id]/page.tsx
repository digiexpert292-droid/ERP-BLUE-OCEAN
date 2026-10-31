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
import { batchById, courseById } from "@/lib/mock/academics"
import {
  examById,
  examRoomName,
  exams,
  gradeFor,
  marksFor,
  resultSheets,
} from "@/lib/mock/exams"
import { studentById } from "@/lib/mock/people"
import { formatDate } from "@/lib/time"

export function generateStaticParams() {
  return exams.map((e) => ({ id: e.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/exams/[id]">): Promise<Metadata> {
  const { id } = await params
  const e = examById(id)
  return { title: e ? `${e.unit} exam` : "Exam" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const e = examById(id)
  if (!e) notFound()
  const batch = batchById(e.batchId)
  const marks = marksFor(e)
  const sheet = resultSheets.find((s) => s.examId === e.id)
  const entered = marks.filter((m) => m.marks !== null || m.absent)
  const sat = marks.filter((m) => m.marks !== null)
  const avg = sat.length
    ? Math.round(sat.reduce((n, m) => n + m.marks!, 0) / sat.length)
    : null

  return (
    <>
      <ProfileHeader
        backHref="/admin/exams"
        backLabel="Exam schedule"
        icon={ClipboardPen}
        title={`Unit ${e.unitNo}: ${e.unit}`}
        subtitle={`${batch.code} · ${courseById(batch.courseId).name}`}
        badges={<StatusBadge status={e.status} tone={examTone[e.status]} />}
        meta={[
          {
            icon: CalendarDays,
            label: `${formatDate(e.date, { weekday: "long", day: "numeric", month: "long" })} · ${e.start}–${e.end} PKT`,
          },
          { icon: DoorOpen, label: examRoomName(e) },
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
            {e.status !== "Scheduled" && (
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
                const s = studentById(m.studentId)!
                return (
                  <TableRow key={m.studentId}>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </TableCell>
                    <TableCell>
                      <PersonCell
                        name={s.name}
                        sub={s.id}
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
                            gradeFor(m.marks).grade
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
