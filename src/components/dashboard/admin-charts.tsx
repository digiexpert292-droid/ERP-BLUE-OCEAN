"use client"

import { DonutChart, GroupedBarChart } from "@/components/charts"

// Chart props include formatter functions, so they are set here on the client side.

export function ProgrammeMixChart({
  data,
}: {
  data: { key: string; label: string; value: number }[]
}) {
  const total = data.reduce((sum, p) => sum + p.value, 0)
  return (
    <DonutChart
      data={data}
      centerLabel={String(total)}
      centerSubLabel="students"
    />
  )
}

export function AttendanceByProgrammeChart({
  data,
}: {
  data: { programme: string; attendance: number }[]
}) {
  return (
    <GroupedBarChart
      data={data}
      xKey="programme"
      className="h-52"
      yFormatter={(v) => `${v}%`}
      emptyMessage="Shown once attendance is marked."
      series={[{ key: "attendance", label: "Attendance %" }]}
    />
  )
}
