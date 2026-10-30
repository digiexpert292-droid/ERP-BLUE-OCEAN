import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { StudentImport } from "@/components/people/student-import"

export const metadata: Metadata = { title: "Import students" }

export default function ImportStudentsPage() {
  return (
    <>
      <BackButton href="/admin/students" label="Students" />
      <PageHeader
        className="mt-2"
        title="Import students"
        description="Upload a CSV to add many students at once. Rows are checked before anything is saved."
      />
      <StudentImport />
    </>
  )
}
