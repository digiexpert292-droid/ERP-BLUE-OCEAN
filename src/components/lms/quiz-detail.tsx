import {
  CalendarRange,
  CheckCircle2,
  Clock,
  FileQuestion,
  Repeat,
  Shuffle,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { PersonCell } from "@/components/shared/person-cell"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { batchById } from "@/lib/mock/academics"
import {
  attemptsFor,
  quizQuestions,
  quizTotal,
  type Quiz,
} from "@/lib/mock/lms"
import { formatDate } from "@/lib/time"

/** Quiz settings, questions with answers, and attempts; shared by admin and trainer. */
export function QuizDetail({
  quiz: q,
  portal,
}: {
  quiz: Quiz
  portal: "admin" | "trainer"
}) {
  const total = quizTotal(q)
  const attempts = attemptsFor(q)
  const taken = attempts.filter((a) => a.score !== undefined)
  const avg = taken.length
    ? Math.round(taken.reduce((n, a) => n + a.score!, 0) / taken.length)
    : 0

  return (
    <>
      <ProfileHeader
        backHref={`/${portal}/quizzes`}
        backLabel="Quizzes"
        icon={FileQuestion}
        title={q.title}
        subtitle={`${batchById(q.batchId).code} · by ${q.createdBy}`}
        badges={
          <StatusBadge
            status={q.status}
            tone={
              q.status === "Pending approval"
                ? "warning"
                : q.status === "Published"
                  ? "success"
                  : "neutral"
            }
          />
        }
        meta={[
          { icon: Clock, label: `${q.timeLimit} min` },
          {
            icon: Repeat,
            label: `${q.attempts} attempt${q.attempts > 1 ? "s" : ""}`,
          },
          {
            icon: CalendarRange,
            label: `${formatDate(q.opens, { day: "numeric", month: "short" })} – ${formatDate(q.closes, { day: "numeric", month: "short" })}`,
          },
          { icon: Shuffle, label: q.shuffle ? "Shuffled" : "Fixed order" },
          {
            icon: CheckCircle2,
            label: `Results ${q.showResults.toLowerCase()}`,
          },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card className="gap-0 py-0">
          <div className="border-b p-4">
            <SectionTitle
              title="Results"
              description={
                taken.length
                  ? `${taken.length} of ${attempts.length} attempted · average ${avg}/${total}`
                  : "No attempts yet."
              }
            />
          </div>
          {attempts.length > 0 && (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attempts.map((a) => (
                  <TableRow key={a.studentId}>
                    <TableCell>
                      <PersonCell name={a.name} sub={a.studentId} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {a.score !== undefined ? `${a.score}/${total}` : "—"}
                    </TableCell>
                    <TableCell>
                      {a.score === undefined ? (
                        <StatusBadge status="Not attempted" tone="neutral" />
                      ) : a.pendingShort ? (
                        <StatusBadge
                          status="Short answers to mark"
                          tone="warning"
                        />
                      ) : (
                        <StatusBadge status="Marked" tone="success" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card className="h-fit">
          <CardContent>
            <SectionTitle title={`Questions (${total} marks)`} />
            <ol className="grid gap-4">
              {quizQuestions(q).map((x, i) => (
                <li key={x.id} className="grid gap-1.5 text-sm">
                  <p className="font-medium">
                    {i + 1}. {x.text}
                  </p>
                  {x.options ? (
                    <ul className="grid gap-0.5 pl-4">
                      {x.options.map((o, k) => (
                        <li
                          key={k}
                          className={
                            k === x.answer
                              ? "font-medium text-success"
                              : "text-muted-foreground"
                          }
                        >
                          {String.fromCharCode(65 + k)}. {o}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pl-4 text-xs text-muted-foreground">
                      Short answer · marked by the trainer
                    </p>
                  )}
                  <p className="pl-4 text-xs text-muted-foreground">
                    {x.marks} mark{x.marks > 1 ? "s" : ""}
                  </p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
