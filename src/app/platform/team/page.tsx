import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { InviteMemberDialog } from "@/components/platform/invite-member-dialog"
import { platformTeam } from "@/lib/mock/platform"
import { platformRoles } from "@/lib/rbac"

export const metadata: Metadata = { title: "Team" }

export default function TeamPage() {
  const roleLabel = (key: string) =>
    platformRoles.find((r) => r.key === key)?.label ?? key
  return (
    <>
      <PageHeader
        title="Team"
        description="People who run the product. They never belong to an institute."
        actions={<InviteMemberDialog />}
      />
      <Card>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Two-step sign-in</TableHead>
                  <TableHead>Last active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {platformTeam.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <PersonCell name={m.name} sub={m.email} />
                    </TableCell>
                    <TableCell>{roleLabel(m.role)}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={m.twoFactor ? "On" : "Off"}
                        tone={m.twoFactor ? "success" : "danger"}
                      />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {m.lastActive}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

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
