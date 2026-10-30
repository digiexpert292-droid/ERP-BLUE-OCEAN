import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { QuizzesTable } from "@/components/lms/quizzes-table"
import { quizzes } from "@/lib/mock/lms"
import { quizRows } from "@/lib/mock/lms-views"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"
import { users } from "@/lib/mock/users"

export const metadata: Metadata = { title: "Quizzes" }

export default function TrainerQuizzesPage() {
  const mine = batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id)
  const canCreate =
    users.find((u) => u.id === "U-007")?.switches?.["quizzes.publish"] ?? true
  return (
    <>
      <PageHeader
        title="Quizzes"
        description="Build quizzes from the question bank. The coordinator approves them before students see them."
        actions={
          canCreate && (
            <Button
              nativeButton={false}
              render={<Link href="/trainer/quizzes/new" />}
            >
              <Plus /> New quiz
            </Button>
          )
        }
      />
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <QuizzesTable
            data={quizRows(quizzes.filter((q) => mine.includes(q.batchId)))}
            hrefBase="/trainer/quizzes"
          />
        </CardContent>
      </Card>
    </>
  )
}
