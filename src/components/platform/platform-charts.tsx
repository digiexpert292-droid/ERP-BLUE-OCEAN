"use client"

import { DonutChart, TrendAreaChart } from "@/components/charts"
import { formatCompact } from "@/lib/format"

// Chart props include formatter functions, so they are set here on the client side.

export function MrrTrendChart({
  data,
}: {
  data: { label: string; mrr: number }[]
}) {
  return (
    <TrendAreaChart
      data={data}
      xKey="label"
      yFormatter={formatCompact}
      series={[{ key: "mrr", label: "MRR (PKR)" }]}
    />
  )
}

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
