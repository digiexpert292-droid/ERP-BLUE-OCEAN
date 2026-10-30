import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ContentBuilder } from "@/components/lms/content-builder"
import { courses } from "@/lib/mock/academics"
import { lessons, resources } from "@/lib/mock/lms"

export const metadata: Metadata = { title: "Lessons" }

export default function LessonsPage() {
  return (
    <>
      <PageHeader
        title="Lessons"
        description="Course content in modules and lessons — video, reading, file or link — plus a shared resource library."
      />
      <ContentBuilder
        courses={courses.map((c) => ({
          id: c.id,
          name: c.name,
          units: c.units,
        }))}
        lessons={lessons}
        resources={resources}
      />
    </>
  )
}
