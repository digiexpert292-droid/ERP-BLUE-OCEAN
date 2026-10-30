import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import { ApprovalsQueue } from "@/components/lms/approvals-queue"
import { QuestionBank } from "@/components/lms/question-bank"
import { QuizzesTable } from "@/components/lms/quizzes-table"
import { courses } from "@/lib/mock/academics"
import { questions } from "@/lib/mock/lms"
import { approvalItems, quizRows } from "@/lib/mock/lms-views"

export const metadata: Metadata = { title: "Quizzes & question bank" }

export default function QuizzesPage() {
  const approvals = approvalItems("/admin/quizzes")
  const withQuestions = courses.filter((c) =>
    questions.some((q) => q.courseId === c.id),
  )
  return (
    <>
      <PageHeader
        title="Quizzes & question bank"
        description="Timed quizzes built from the question bank. Trainer quizzes and unit marks wait here for approval."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/quizzes/new" />}
          >
            <Plus /> New quiz
          </Button>
        }
      />
      <Tabs defaultValue="quizzes">
        <TabsList className="mb-4">
          <TabsTrigger value="quizzes" className="px-3">
            Quizzes
          </TabsTrigger>
          <TabsTrigger value="bank" className="px-3">
            Question bank
          </TabsTrigger>
          <TabsTrigger value="approvals" className="px-3">
            Approvals
            {approvals.length > 0 && (
              <span className="ml-1 rounded-full bg-warning px-1.5 text-[10px] font-semibold text-white">
                {approvals.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="quizzes">
          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <QuizzesTable data={quizRows()} hrefBase="/admin/quizzes" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="bank">
          <QuestionBank
            courses={withQuestions.map((c) => ({
              id: c.id,
              name: c.name,
              units: c.units,
            }))}
            questions={questions}
          />
        </TabsContent>
        <TabsContent value="approvals">
          <ApprovalsQueue items={approvals} />
        </TabsContent>
      </Tabs>
    </>
  )
}
