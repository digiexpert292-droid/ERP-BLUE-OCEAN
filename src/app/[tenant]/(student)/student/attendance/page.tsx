import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { AttendanceRecord } from "@/components/schedule/attendance-record"
import { getContext } from "@/server/context/context"
import {
  LOW_ATTENDANCE_LIMIT as LOW,
  ownStudentId,
  studentAttendance,
} from "@/server/modules/schedule/attendance-stats"

export const metadata: Metadata = { title: "Attendance" }

async function Attendance() {
  const ctx = await getContext()
  const studentId = await ownStudentId(ctx)
  return (
    <AttendanceRecord
      data={studentId ? await studentAttendance(ctx, studentId) : null}
      emptyText="Your marks appear here after each class."
      warning={`Your attendance is below ${LOW}%. Talk to your trainer about catching up.`}
    />
  )
}

export default function StudentAttendancePage() {
  return (
    <>
      <PageHeader
        title="Attendance"
        description={`Every class you have attended. Keep it above ${LOW}% to sit your exams.`}
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Attendance />
      </Suspense>
    </>
  )
}
