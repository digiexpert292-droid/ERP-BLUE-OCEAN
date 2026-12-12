import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { StudentForm } from "@/components/people/student-form"
import { getContext } from "@/server/context/context"
import { openBatches } from "@/server/modules/students/students"

export const metadata: Metadata = { title: "Add student" }

async function Form() {
  return <StudentForm batches={await openBatches(await getContext())} />
}

export default function NewStudentPage() {
  return (
    <>
      <BackButton href="/admin/students" label="Students" />
      <PageHeader
        className="mt-2"
        title="Add student"
        description="Creates the student record with the next student ID and, if chosen, enrols them in a batch."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Form />
      </Suspense>
    </>
  )
}
