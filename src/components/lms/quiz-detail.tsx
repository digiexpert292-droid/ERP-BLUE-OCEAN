import {
  CalendarRange,
  CheckCircle2,
  Clock,
  FileQuestion,
  MessageSquareWarning,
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
import { QuizActions } from "@/components/lms/quiz-actions"
import { ScoreDistributionChart } from "@/components/lms/quiz-charts"
import { ShortAnswerMarker } from "@/components/lms/short-answer-marker"
import { formatDate } from "@/lib/time"
import type { QuizResults } from "@/server/modules/lms/attempts"
import type { QuizDetail as Detail } from "@/server/modules/lms/quizzes"

const bands = ["0–39%", "40–59%", "60–79%", "80–100%"]
const bandOf = (percent: number) =>
  percent < 40 ? 0 : percent < 60 ? 1 : percent < 80 ? 2 : 3

const percentOf = (r: { score?: number; max?: number }) =>
  r.max ? Math.round((r.score! / r.max) * 100) : 0

const duration = (seconds: number) =>
  seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`

/** Campus "2026-12-04 14:05" as "4 Dec, 14:05". */
const when = (stamp: string) => {
  const [date, time] = stamp.split(" ")
  return `${formatDate(date!, { day: "numeric", month: "short" })}, ${time}`
}

/**
 * Quiz settings, questions with answers, attempts, question statistics, the
 * lockdown log and written answers to mark; shared by admin and trainer.
 */
export function QuizDetail({
  quiz: q,
  results,
  canMark,
  portal,
}: {
  quiz: Detail
  results: QuizResults
  canMark: boolean
  portal: "admin" | "trainer"
}) {
  const total = q.totalMarks
  const taken = q.roster.filter((r) => r.score !== undefined)
  const avg = taken.length
    ? Math.round(taken.reduce((n, r) => n + percentOf(r), 0) / taken.length)
    : 0
  const distribution = bands.map((band, i) => ({
    band,
    students: taken.filter((r) => bandOf(percentOf(r)) === i).length,
  }))
  const toMark = results.toMark.filter((t) => t.marks === undefined).length
  const statted = results.items.filter((i) => i.seen > 0)
  const o = q.options

  return (
    <>
      <ProfileHeader
        backHref={`/${portal}/quizzes`}
        backLabel="Quizzes"
        icon={FileQuestion}
        title={q.title}
        subtitle={`${q.batchCode} · by ${q.createdBy}`}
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
            label: `${q.maxAttempts} attempt${q.maxAttempts > 1 ? "s" : ""}`,
          },
          {
            icon: CalendarRange,
            label: `${formatDate(q.opens, { day: "numeric", month: "short" })} – ${formatDate(q.closes, { day: "numeric", month: "short" })}`,
          },
          { icon: Shuffle, label: q.shuffle ? "Shuffled" : "Fixed order" },
          {
            icon: CheckCircle2,
            label: q.resultsImmediate
              ? "Results immediately"
              : "Results once the quiz closes",
          },
        ]}
        actions={
          <QuizActions quiz={q} editHref={`/${portal}/quizzes/${q.id}/edit`} />
        }
      />

      {q.returnNote && q.status === "Draft" && (
        <Card className="mb-4 border-warning/40 bg-warning/5">
          <CardContent className="flex gap-3 text-sm">
            <MessageSquareWarning className="size-5 shrink-0 text-warning" />
            <div>
              <p className="font-medium">Returned by the coordinator</p>
              <p className="whitespace-pre-line text-muted-foreground">
                {q.returnNote}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="grid min-w-0 content-start gap-4">
          <Card className="gap-0 py-0">
            <div className="border-b p-4">
              <SectionTitle
                title="Results"
                description={
                  taken.length
                    ? `${taken.length} of ${q.roster.length} submitted · average ${avg}%${q.maxAttempts > 1 ? " · best attempt counts" : ""}`
                    : "No attempts yet."
                }
              />
            </div>
            {q.roster.length > 0 ? (
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {q.roster.map((r) => (
                    <TableRow key={r.studentId}>
                      <TableCell>
                        <PersonCell name={r.name} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.score !== undefined ? `${r.score}/${r.max}` : "—"}
                      </TableCell>
                      <TableCell>
                        {r.score !== undefined ? (
                          <StatusBadge status="Submitted" tone="success" />
                        ) : r.attempts ? (
                          <StatusBadge status="In progress" tone="info" />
                        ) : (
                          <StatusBadge status="Not attempted" tone="neutral" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">
                No students on this batch yet.
              </p>
            )}
          </Card>

          {results.toMark.length > 0 && (
            <Card className="gap-0 py-0">
              <div className="border-b p-4">
                <SectionTitle
                  title="Written answers"
                  description={
                    toMark
                      ? `${toMark} waiting for marks. Saving adds them to the student's score.`
                      : "All marked."
                  }
                />
              </div>
              <ShortAnswerMarker items={results.toMark} canMark={canMark} />
            </Card>
          )}

          {statted.length > 0 && (
            <Card className="gap-0 py-0">
              <div className="border-b p-4">
                <SectionTitle
                  title="Question statistics"
                  description="From submitted attempts. Written answers have no right share."
                />
              </div>
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Question</TableHead>
                    <TableHead className="text-right">Answered</TableHead>
                    <TableHead className="text-right">Right</TableHead>
                    <TableHead className="text-right">Avg time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statted.map((item) => (
                    <TableRow key={item.questionId}>
                      <TableCell
                        className="max-w-72 truncate"
                        title={item.text}
                      >
                        {item.text}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.answered}/{item.seen}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.correctPercent !== null
                          ? `${item.correctPercent}%`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.averageSeconds !== null
                          ? duration(item.averageSeconds)
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}

          {results.attempts.length > 0 && (
            <Card className="gap-0 py-0">
              <div className="border-b p-4">
                <SectionTitle title="Attempts" />
              </div>
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                    <TableHead className="text-right">Tab switches</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.attempts.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        {a.name}
                        {q.maxAttempts > 1 && (
                          <span className="text-muted-foreground">
                            {" "}
                            · #{a.attemptNo}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {when(a.started)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {a.submitted ? (
                          when(a.submitted)
                        ) : (
                          <StatusBadge status="In progress" tone="info" />
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {a.score !== undefined ? `${a.score}/${a.max}` : "—"}
                        {a.pendingManual > 0 && (
                          <span className="block text-xs text-warning">
                            {a.pendingManual} to mark
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {a.tabSwitches}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>

        <div className="grid content-start gap-4">
          {taken.length > 0 && (
            <Card>
              <CardContent>
                <SectionTitle title="Score spread" />
                <ScoreDistributionChart data={distribution} />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent>
              <SectionTitle title="Exam options" />
              <ul className="grid gap-1 text-sm">
                <li>
                  Wrong answers:{" "}
                  {o.negative
                    ? `lose ${o.negative * 100}% of the marks`
                    : "no negative marking"}
                </li>
                {o.draw && (
                  <li>
                    Each student gets {o.draw} of {q.questions.length} questions
                  </li>
                )}
                {o.sectionsByUnit && <li>Sections by unit</li>}
                {o.perQuestionSeconds && (
                  <li>{o.perQuestionSeconds} seconds per question</li>
                )}
                <li>After submitting: {o.review.toLowerCase()}</li>
                <li>Lockdown: {o.lockdown ? "on" : "off"}</li>
                {q.accommodations.map((a) => (
                  <li key={a.studentId}>
                    Extra time: {a.name}, +{a.extraMinutes} min
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          {results.events.length > 0 && (
            <Card>
              <CardContent>
                <SectionTitle
                  title="Lockdown log"
                  description="When students left the quiz tab or full screen."
                />
                <ul className="max-h-72 divide-y overflow-y-auto text-sm">
                  {results.events.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        {e.name}
                        <span className="block text-xs text-muted-foreground">
                          {e.kind}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {when(e.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <Card className="h-fit">
            <CardContent>
              <SectionTitle title={`Questions (${total} marks)`} />
              {q.questions.length ? (
                <ol className="grid gap-4">
                  {q.questions.map((x, i) => (
                    <li key={x.id} className="grid gap-1.5 text-sm">
                      <p className="font-medium whitespace-pre-line">
                        {i + 1}. {x.text}
                      </p>
                      {x.options ? (
                        <ul className="grid gap-0.5 pl-4">
                          {x.options.map((opt, k) => (
                            <li
                              key={k}
                              className={
                                k === x.answer || x.answers?.includes(k)
                                  ? "font-medium text-success"
                                  : "text-muted-foreground"
                              }
                            >
                              {String.fromCharCode(65 + k)}. {opt}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="pl-4 text-xs text-muted-foreground">
                          {x.type}
                        </p>
                      )}
                      <p className="ps-4 text-xs text-muted-foreground">
                        {x.unit} · {x.marks} mark{x.marks > 1 ? "s" : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No questions picked yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
