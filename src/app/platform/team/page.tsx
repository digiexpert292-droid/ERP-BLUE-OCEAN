import type { Metadata } from "next"
import { Suspense } from "react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { platformRoles } from "@/lib/rbac"
import { campusClock, formatDate } from "@/lib/time"
import { listTeam } from "@/server/platform/platform"

export const metadata: Metadata = { title: "Team" }

async function Team() {
  const team = await listTeam()
  return (
    <Card>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Two-step sign-in</TableHead>
                <TableHead>Last sign-in</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <PersonCell name={m.name} sub={m.email} />
                  </TableCell>
                  <TableCell>{m.role}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={m.twoFactor ? "On" : "Off"}
                      tone={m.twoFactor ? "success" : "danger"}
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {m.lastActive
                      ? formatDate(campusClock(new Date(m.lastActive)).date)
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={m.active ? "Active" : "Off"}
                      tone={m.active ? "success" : "neutral"}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

export default function TeamPage() {
  return (
    <>
      <PageHeader
        title="Team"
        description="People who run the product. They never belong to an institute."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Team />
      </Suspense>
      <Card className="mt-6">
        <CardContent>
          <SectionTitle title="Roles" description="What each role can do." />
          <ul className="grid gap-3 sm:grid-cols-3">
            {platformRoles.map((r) => (
              <li key={r.key} className="rounded-lg border p-3 text-sm">
                <p className="font-medium">{r.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.description}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  )
}
