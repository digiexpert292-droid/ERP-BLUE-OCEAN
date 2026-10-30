import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { StudentForm } from "@/components/people/student-form"

export const metadata: Metadata = { title: "Add student" }

export default function NewStudentPage() {
  return (
    <>
      <BackButton href="/admin/students" label="Students" />
      <PageHeader
        className="mt-2"
        title="Add student"
        description="Creates the student record, enrols them in a batch and raises the first invoice."
      />
      <StudentForm />
    </>
  )
}
