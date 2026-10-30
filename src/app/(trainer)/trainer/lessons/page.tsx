import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ContentBuilder } from "@/components/lms/content-builder"
import { courseById } from "@/lib/mock/academics"
import { lessons, resources } from "@/lib/mock/lms"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"
import { users } from "@/lib/mock/users"

export const metadata: Metadata = { title: "Lessons" }

export default function TrainerLessonsPage() {
  // Only courses of the trainer's own batches.
  const courseIds = [
    ...new Set(batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.courseId)),
  ]
  const myCourses = courseIds.map(courseById)
  const canEdit =
    users.find((u) => u.id === "U-007")?.switches?.["lessons.manage"] ?? true

  return (
    <>
      <PageHeader
        title="Lessons"
        description="Lessons and materials for the courses you teach."
      />
      <ContentBuilder
        courses={myCourses.map((c) => ({
          id: c.id,
          name: c.name,
          units: c.units,
        }))}
        lessons={lessons.filter((l) => courseIds.includes(l.courseId))}
        resources={resources.filter((r) => courseIds.includes(r.courseId))}
        canEdit={canEdit}
      />
    </>
  )
}
