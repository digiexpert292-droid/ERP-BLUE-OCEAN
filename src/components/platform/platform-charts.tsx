"use client"

import { DonutChart, GroupedBarChart } from "@/components/charts"
import { formatCompact } from "@/lib/format"

// Chart props include formatter functions, so they are set here on the client side.

export function PlanMixChart({
  data,
}: {
  data: { key: string; label: string; value: number }[]
}) {
  const total = data.reduce((sum, p) => sum + p.value, 0)
  return (
    <DonutChart
      data={data}
      centerLabel={String(total)}
      centerSubLabel="institutes"
    />
  )
}

export function AiCreditsChart({
  data,
}: {
  data: { name: string; credits: number }[]
}) {
  return (
    <GroupedBarChart
      data={data}
      xKey="name"
      className="h-56"
      yFormatter={formatCompact}
      series={[{ key: "credits", label: "AI credits" }]}
    />
  )
}
