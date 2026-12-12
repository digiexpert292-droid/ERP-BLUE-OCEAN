import Link from "next/link"
import { notFound } from "next/navigation"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ApprovalsQueue,
  type ApprovalItem,
} from "@/components/lms/approvals-queue"
import { QuestionBankContent } from "@/components/lms/question-bank-content"
import { QuizBuilder } from "@/components/lms/quiz-builder"
import { QuizDetail } from "@/components/lms/quiz-detail"
import { QuizzesTable } from "@/components/lms/quizzes-table"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { quizResults } from "@/server/modules/lms/attempts"
import { marksApprovals } from "@/server/modules/lms/marks"
import { listQuestions } from "@/server/modules/lms/questions"
import {
  approvalItems,
  getQuiz,
  listQuizzes,
  quizBatches,
} from "@/server/modules/lms/quizzes"
import { mayDo } from "@/server/modules/lms/scope"

// Database-backed bodies of the admin and trainer quiz pages.

type Portal = "admin" | "trainer"

/** Quizzes, question bank and (with full access) the approvals queue. */
export async function QuizzesBody({
  portal,
  tab,
}: {
  portal: Portal
  /** Opens on this tab, e.g. "approvals" from the approvals bell. */
  tab?: Promise<string | undefined>
}) {
  const ctx = await getContext()
  const [rows, quizApprovals, marks, canCreate] = await Promise.all([
    listQuizzes(ctx),
    approvalItems(ctx),
    marksApprovals(ctx),
    mayDo(ctx, "quizzes.publish"),
  ])
  const hrefBase = `/${portal}/quizzes`
  const showApprovals = portal === "admin"
  const approvals: ApprovalItem[] = [
    ...quizApprovals.map((a) => ({
      id: a.id,
      kind: "Quiz" as const,
      title: a.title,
      batch: a.batch,
      by: a.by,
      date: a.date,
      detail: `${a.questions} questions · opens ${a.opens}`,
      href: `${hrefBase}/${a.id}`,
    })),
    ...marks.map((m) => ({
      id: m.id,
      kind: "Marks" as const,
      title: m.unit,
      batch: m.batch,
      by: m.by,
      date: m.date,
      detail: `${m.students} students`,
      marks: m.rows,
    })),
  ]
  return (
    <Tabs
      defaultValue={
        showApprovals && (await tab) === "approvals" ? "approvals" : "quizzes"
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TabsList>
          <TabsTrigger value="quizzes" className="px-3">
            Quizzes
          </TabsTrigger>
          <TabsTrigger value="bank" className="px-3">
            Question bank
          </TabsTrigger>
          {showApprovals && (
            <TabsTrigger value="approvals" className="px-3">
              Approvals
              {approvals.length > 0 && (
                <span className="ml-1 rounded-full bg-warning px-1.5 text-[10px] font-semibold text-white">
                  {approvals.length}
                </span>
              )}
            </TabsTrigger>
          )}
        </TabsList>
        {canCreate && (
          <Button
            className="ms-auto"
            nativeButton={false}
            render={<Link href={`${hrefBase}/new`} />}
          >
            <Plus /> New quiz
          </Button>
        )}
      </div>
      <TabsContent value="quizzes">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <QuizzesTable data={rows} hrefBase={hrefBase} />
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="bank">
        <QuestionBankContent />
      </TabsContent>
      {showApprovals && (
        <TabsContent value="approvals">
          <ApprovalsQueue items={approvals} />
        </TabsContent>
      )}
    </Tabs>
  )
}

/** The quiz builder, for a new quiz or (with `params`) an existing one. */
export async function QuizBuilderBody({
  portal,
  params,
}: {
  portal: Portal
  params?: Promise<{ id: string }>
}) {
  const ctx = await getContext()
  const initial = params ? await getQuiz(ctx, (await params).id) : undefined
  if (initial === null || (initial && !initial.canEdit)) notFound()
  if (!initial && !(await mayDo(ctx, "quizzes.publish"))) notFound()
  const [batches, questions] = await Promise.all([
    quizBatches(ctx),
    listQuestions(ctx),
  ])
  // A quiz on a finished batch still edits against its own batch.
  const all =
    initial && !batches.some((b) => b.id === initial.batchId)
      ? [
          ...batches,
          {
            id: initial.batchId,
            code: initial.batchCode,
            courseId: initial.courseId,
            units: [...new Set(initial.questions.map((q) => q.unit))],
            students: initial.roster.map((r) => ({
              id: r.studentId,
              name: r.name,
            })),
          },
        ]
      : batches
  return (
    <QuizBuilder
      batches={all}
      questions={questions}
      mode={portal}
      backHref={`/${portal}/quizzes`}
      today={campusToday()}
      initial={initial}
    />
  )
}

/** One quiz; 404 when it is not the viewer's. */
export async function QuizView({
  params,
  portal,
}: {
  params: Promise<{ id: string }>
  portal: Portal
}) {
  const { id } = await params
  const ctx = await getContext()
  // Results first: reading them closes attempts left open past their deadline.
  const results = await quizResults(ctx, id)
  const quiz = results && (await getQuiz(ctx, id))
  if (!results || !quiz) notFound()
  return (
    <QuizDetail
      quiz={quiz}
      results={results}
      canMark={await mayDo(ctx, "marks.edit")}
      portal={portal}
    />
  )
}
