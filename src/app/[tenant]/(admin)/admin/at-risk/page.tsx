import type { Metadata } from "next"
import { AlertTriangle, Users } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AiBadge } from "@/components/ai/ai-badge"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { getContext } from "@/server/context/context"
import { atRiskStudents } from "@/server/modules/ai/features"

export const metadata: Metadata = { title: "At-risk students" }

/** A suggested next step for each kind of reason. */
function actionsFor(reasons: string[]) {
  const out: string[] = []
  if (reasons.some((r) => r.startsWith("Attendance")))
    out.push("Call the guardian")
  if (reasons.some((r) => r.startsWith("Average")))
    out.push("Offer an extra class")
  if (reasons.some((r) => r.startsWith("Fees"))) out.push("Send a fee reminder")
  return out
}

export default function AtRiskPage() {
  return (
    <>
      <PageHeader
        title="At-risk students"
        description="Students flagged from attendance, marks and overdue fees. Suggestions only: nothing is sent or changed until someone acts."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <AtRisk />
      </Suspense>
    </>
  )
}

async function AtRisk() {
  const list = await atRiskStudents(await getContext())
  const high = list.filter((s) => s.risk.level === "High").length
  if (!list.length)
    return (
      <EmptyState
        icon={Users}
        title="No students at risk"
        description="Students below 75% attendance, under 50% average or with overdue fees appear here."
      />
    )
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <StatCard
          label="High risk"
          value={String(high)}
          icon={AlertTriangle}
          tone="danger"
          hint="two or more warning signs"
        />
        <StatCard
          label="Medium risk"
          value={String(list.length - high)}
          icon={Users}
          tone="warning"
          hint="one warning sign"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="grid gap-3 p-4">
          <AiBadge className="w-fit" />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead>Why</TableHead>
                <TableHead>Suggested action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.studentNo} · {s.batch}
                    </p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={s.risk.level}
                      tone={s.risk.level === "High" ? "danger" : "warning"}
                    />
                  </TableCell>
                  <TableCell>
                    <ul className="grid gap-0.5 text-sm">
                      {s.risk.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell className="text-sm">
                    {actionsFor(s.risk.reasons).join(" · ")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  )
}
