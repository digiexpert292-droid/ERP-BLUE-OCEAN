import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Building2, Sparkles } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AiCreditsChart } from "@/components/platform/platform-charts"
import { formatNumber } from "@/lib/format"
import { campusToday, formatDate } from "@/lib/time"
import { listAiUsage } from "@/server/platform/platform"

export const metadata: Metadata = { title: "AI usage" }

async function AiUsage() {
  const rows = await listAiUsage()
  const total = rows.reduce((n, r) => n + r.aiUsed, 0)
  const month = formatDate(`${campusToday().slice(0, 7)}-01`, {
    month: "long",
    year: "numeric",
  })
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Credits used this month"
          value={formatNumber(total)}
          icon={Sparkles}
          hint={month}
        />
        <StatCard
          label="Institutes with AI on"
          value={`${rows.filter((r) => r.aiOn).length} of ${rows.length}`}
          icon={Building2}
          tone="ocean"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Credits by institute</CardTitle>
            <CardDescription>{month}</CardDescription>
          </CardHeader>
          <CardContent>
            <AiCreditsChart
              data={rows.map((r) => ({ name: r.name, credits: r.aiUsed }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>AI per institute</CardTitle>
            <CardDescription>
              Switch AI on or off from the institute&apos;s Modules tab.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {rows.map((r) => (
                <li key={r.slug} className="flex items-center gap-3 py-3">
                  <Link
                    href={`/platform/institutes/${r.slug}`}
                    className="min-w-0 flex-1 text-sm hover:underline"
                  >
                    <span className="block font-medium">{r.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatNumber(r.aiUsed)} of{" "}
                      {formatNumber(r.limits.aiCredits)} credits
                    </span>
                  </Link>
                  <StatusBadge
                    status={r.aiOn ? "On" : "Off"}
                    tone={r.aiOn ? "success" : "neutral"}
                  />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function AiUsagePage() {
  return (
    <>
      <PageHeader
        title="AI usage"
        description="AI credits each institute used this month, and who has AI switched on."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <AiUsage />
      </Suspense>
    </>
  )
}
