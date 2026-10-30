"use client"

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

type Series = { key: string; label: string; color?: string }

function toConfig(series: Series[]): ChartConfig {
  return Object.fromEntries(
    series.map((s, i) => [
      s.key,
      { label: s.label, color: s.color ?? `var(--chart-${i + 1})` },
    ]),
  )
}

type ChartRow = Record<string, string | number>

type CartesianProps = {
  data: ChartRow[]
  xKey: string
  series: Series[]
  className?: string
  /** Format Y-axis ticks, e.g. compact currency. */
  yFormatter?: (value: number) => string
}

export function TrendAreaChart({
  data,
  xKey,
  series,
  className,
  yFormatter,
}: CartesianProps) {
  const config = toConfig(series)
  return (
    <ChartContainer
      config={config}
      className={cn("aspect-auto h-64 w-full", className)}
    >
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          {series.map((s) => (
            <linearGradient
              key={s.key}
              id={`fill-${s.key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="5%"
                stopColor={`var(--color-${s.key})`}
                stopOpacity={0.35}
              />
              <stop
                offset="95%"
                stopColor={`var(--color-${s.key})`}
                stopOpacity={0.02}
              />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={yFormatter}
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent indicator="line" />}
        />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
        {series.map((s) => (
          <Area
            key={s.key}
            dataKey={s.key}
            type="monotone"
            stroke={`var(--color-${s.key})`}
            strokeWidth={2}
            fill={`url(#fill-${s.key})`}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  )
}

export function GroupedBarChart({
  data,
  xKey,
  series,
  className,
  yFormatter,
}: CartesianProps) {
  const config = toConfig(series)
  return (
    <ChartContainer
      config={config}
      className={cn("aspect-auto h-64 w-full", className)}
    >
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={yFormatter}
        />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
        {series.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            fill={`var(--color-${s.key})`}
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}

type DonutProps = {
  data: { key: string; label: string; value: number }[]
  className?: string
  /** Text in the centre, e.g. the total. */
  centerLabel?: string
  centerSubLabel?: string
}

export function DonutChart({
  data,
  className,
  centerLabel,
  centerSubLabel,
}: DonutProps) {
  const config = toConfig(data.map((d) => ({ key: d.key, label: d.label })))
  return (
    <ChartContainer
      config={config}
      className={cn("relative mx-auto aspect-square h-56", className)}
    >
      <PieChart>
        <ChartTooltip
          content={<ChartTooltipContent nameKey="key" hideLabel />}
        />
        <Pie
          data={data}
          dataKey="value"
          nameKey="key"
          innerRadius="62%"
          outerRadius="90%"
          paddingAngle={2}
          strokeWidth={0}
        >
          {data.map((d) => (
            <Cell key={d.key} fill={`var(--color-${d.key})`} />
          ))}
        </Pie>
        {centerLabel && (
          <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
            <tspan
              x="50%"
              dy="-0.3em"
              className="fill-foreground text-2xl font-semibold"
            >
              {centerLabel}
            </tspan>
            {centerSubLabel && (
              <tspan
                x="50%"
                dy="1.6em"
                className="fill-muted-foreground text-xs"
              >
                {centerSubLabel}
              </tspan>
            )}
          </text>
        )}
      </PieChart>
    </ChartContainer>
  )
}
