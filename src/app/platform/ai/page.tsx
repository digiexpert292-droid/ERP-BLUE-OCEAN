import type { Metadata } from "next"
import { Building2, Gauge, Sparkles } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { AiSwitches } from "@/components/platform/ai-switches"
import { AiCreditsChart } from "@/components/platform/platform-charts"
import { aiUsage, statsFor } from "@/lib/mock/platform"
import { tenants } from "@/lib/mock/tenants"
import { plans } from "@/lib/modules"
import { formatNumber } from "@/lib/format"

export const metadata: Metadata = { title: "AI usage" }

const THIS_MONTH = "2026-10"

const planCredits = [
  { plan: "Starter", credits: "Add-on packs only" },
  { plan: "Growth", credits: "Add-on packs only" },
  { plan: "Pro", credits: "10,000 / month included" },
  { plan: "Enterprise", credits: "50,000 / month included" },
]

export default function AiUsagePage() {
  const month = aiUsage.filter((u) => u.month === THIS_MONTH)
  const total = month.reduce((n, u) => n + u.credits, 0)
  const byInstitute = tenants.map((t) => ({
    name: t.branding.displayName,
    credits: month
      .filter((u) => u.slug === t.slug)
      .reduce((n, u) => n + u.credits, 0),
  }))
  const features = [...new Set(month.map((u) => u.feature))].map((f) => ({
    feature: f,
    credits: month
      .filter((u) => u.feature === f)
      .reduce((n, u) => n + u.credits, 0),
  }))
  const enabled = tenants.filter((t) => t.modules.includes("ai"))

  return (
    <>
      <PageHeader
        title="AI usage"
        description="AI credits used by each institute and feature, and who has AI switched on."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Credits used this month"
          value={formatNumber(total)}
          icon={Sparkles}
        />
        <StatCard
          label="Institutes with AI"
          value={`${enabled.length} of ${tenants.length}`}
          icon={Building2}
          tone="ocean"
        />
        <StatCard
          label="Top feature"
          value={
            features.toSorted((a, b) => b.credits - a.credits)[0]?.feature ??
            "—"
          }
          icon={Gauge}
          tone="success"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Credits by institute</CardTitle>
            <CardDescription>October 2026</CardDescription>
          </CardHeader>
          <CardContent>
            <AiCreditsChart data={byInstitute} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By feature</CardTitle>
            <CardDescription>October 2026</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-4">
              {features.map((f) => (
                <li key={f.feature} className="grid gap-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{f.feature}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {formatNumber(f.credits)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-ocean-500"
                      style={{
                        width: `${total ? Math.round((f.credits / total) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>AI per institute</CardTitle>
            <CardDescription>
              Switching AI on also turns on the modules it needs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AiSwitches
              institutes={tenants.map((t) => ({
                slug: t.slug,
                name: t.branding.displayName,
                plan: plans.find((p) => p.id === t.planId)!.name,
                enabled: t.modules.includes("ai"),
                used: statsFor(t.slug)?.aiCredits ?? 0,
                limit: t.limits.aiCredits,
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Credits per plan</CardTitle>
            <CardDescription>Extra packs: PKR 5,000 / 10,000</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {planCredits.map((p) => (
                <li key={p.plan} className="flex justify-between gap-3 py-2">
                  <span className="font-medium">{p.plan}</span>
                  <span className="text-muted-foreground">{p.credits}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
