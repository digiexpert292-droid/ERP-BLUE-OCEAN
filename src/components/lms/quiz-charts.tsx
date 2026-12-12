"use client"

import { GroupedBarChart } from "@/components/charts"

// Chart props include formatter functions, so they are set here on the client side.

export function ScoreDistributionChart({
  data,
}: {
  data: { band: string; students: number }[]
}) {
  return (
    <GroupedBarChart
      data={data}
      xKey="band"
      className="h-48"
      yFormatter={(v) => String(v)}
      series={[{ key: "students", label: "Students" }]}
    />
  )
}
