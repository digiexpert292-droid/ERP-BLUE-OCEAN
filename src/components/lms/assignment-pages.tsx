import { notFound } from "next/navigation"
import { AssignmentDetail } from "@/components/lms/assignment-detail"
import { AssignmentsManager } from "@/components/lms/assignments-manager"
import { RubricLibrary } from "@/components/lms/rubric-builder"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import {
  assignmentBatches,
  getAssignment,
  listAssignments,
  listRubrics,
} from "@/server/modules/lms/assignments"
import { mayDo } from "@/server/modules/lms/scope"

// Database-backed bodies of the admin and trainer assignment pages.

/** The assignments the viewer manages, with "New assignment". */
export async function AssignmentsList({
  portal,
}: {
  portal: "admin" | "trainer"
}) {
  const ctx = await getContext()
  const [rows, batches, rubrics, canCreate] = await Promise.all([
    listAssignments(ctx),
    assignmentBatches(ctx),
    listRubrics(ctx),
    mayDo(ctx, "assignments.create"),
  ])
  return (
    <AssignmentsManager
      rows={rows}
      batches={batches}
      hrefBase={`/${portal}/assignments`}
      today={campusToday()}
      canCreate={canCreate}
      rubrics={rubrics.map((r) => ({ id: r.id, title: r.title }))}
    />
  )
}

/** The institute's marking rubrics. */
export async function RubricsList() {
  const rubrics = await listRubrics(await getContext())
  // Remount after a save so rubrics added on screen pick up their new ids.
  return (
    <RubricLibrary key={rubrics.map((r) => r.id).join()} initial={rubrics} />
  )
}

/** One assignment with its roster; 404 when it is not the viewer's. */
export async function AssignmentView({
  params,
  portal,
}: {
  params: Promise<{ id: string }>
  portal: "admin" | "trainer"
}) {
  const { id } = await params
  const ctx = await getContext()
  const assignment = await getAssignment(ctx, id)
  if (!assignment) notFound()
  const [batches, rubrics] = assignment.canEdit
    ? await Promise.all([assignmentBatches(ctx), listRubrics(ctx)])
    : [[], []]
  return (
    <AssignmentDetail
      assignment={assignment}
      portal={portal}
      batches={batches}
      rubrics={rubrics}
      today={campusToday()}
    />
  )
}
