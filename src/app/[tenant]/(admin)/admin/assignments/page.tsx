import type { Metadata } from "next"
import { Suspense } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { AssignmentsList, RubricsList } from "@/components/lms/assignment-pages"

export const metadata: Metadata = { title: "Assignments" }

export default function AssignmentsPage() {
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Briefs, due dates, submissions and marking across all batches."
      />
      <Tabs defaultValue="assignments">
        <TabsList className="mb-4">
          <TabsTrigger value="assignments" className="px-3">
            Assignments
          </TabsTrigger>
          <TabsTrigger value="rubrics" className="px-3">
            Rubrics
          </TabsTrigger>
        </TabsList>
        <TabsContent value="assignments">
          <Suspense fallback={<DetailSkeleton />}>
            <AssignmentsList portal="admin" />
          </Suspense>
        </TabsContent>
        <TabsContent value="rubrics">
          <Suspense fallback={<DetailSkeleton />}>
            <RubricsList />
          </Suspense>
        </TabsContent>
      </Tabs>
    </>
  )
}
