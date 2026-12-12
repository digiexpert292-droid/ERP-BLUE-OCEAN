import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ChildHeading, NoChildren } from "@/components/parent/children"
import { AttendanceRecord } from "@/components/schedule/attendance-record"
import { getContext } from "@/server/context/context"
import {
  LOW_ATTENDANCE_LIMIT as LOW,
  studentAttendance,
} from "@/server/modules/schedule/attendance-stats"
import { ownChildren } from "@/server/modules/students/own"

export const metadata: Metadata = { title: "Attendance" }

async function ChildrenAttendance() {
  const ctx = await getContext()
  const children = await ownChildren(ctx)
  if (!children.length) return <NoChildren />
  const records = await Promise.all(
    children.map((c) => studentAttendance(ctx, c.id)),
  )
  return (
    <div className="grid gap-10">
      {children.map((c, i) => (
        <section key={c.id} className="grid gap-4">
          <ChildHeading child={c} />
          <div>
            <AttendanceRecord
              data={records[i]}
              emptyText="Marks appear here after each class."
              warning={`${c.name.split(" ")[0]}'s attendance is below ${LOW}%. Students need ${LOW}% to sit their exams.`}
            />
          </div>
        </section>
      ))}
    </div>
  )
}

export default function ParentAttendancePage() {
  return (
    <>
      <PageHeader
        title="Attendance"
        description={`Every marked class. Students need ${LOW}% attendance to sit their exams.`}
      />
      <Suspense fallback={<DetailSkeleton />}>
        <ChildrenAttendance />
      </Suspense>
    </>
  )
}
