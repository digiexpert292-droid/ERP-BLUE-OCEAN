import type { Metadata } from "next"
import { Clock, Inbox, TriangleAlert } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  SupportInbox,
  type TicketRow,
} from "@/components/platform/support-inbox"
import { supportTickets } from "@/lib/mock/platform"
import { subdomainFor, tenants } from "@/lib/mock/tenants"

export const metadata: Metadata = { title: "Support" }

export default function SupportPage() {
  const rows: TicketRow[] = supportTickets.map((t) => ({
    ...t,
    institute:
      tenants.find((x) => x.slug === t.slug)?.branding.displayName ?? t.slug,
    subdomain: subdomainFor(t.slug),
  }))
  const open = rows.filter((t) => t.status === "Open")
  return (
    <>
      <PageHeader
        title="Support"
        description="Questions and problems raised by institutes."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Open" value={String(open.length)} icon={Inbox} />
        <StatCard
          label="High priority"
          value={String(
            rows.filter((t) => t.priority === "High" && t.status !== "Resolved")
              .length,
          )}
          icon={TriangleAlert}
          tone="danger"
        />
        <StatCard
          label="Waiting on institute"
          value={String(rows.filter((t) => t.status === "Waiting").length)}
          icon={Clock}
          tone="ocean"
        />
      </div>
      <SupportInbox tickets={rows} />
    </>
  )
}
