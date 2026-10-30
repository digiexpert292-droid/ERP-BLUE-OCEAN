import type { Metadata } from "next"
import { FileClock, FileWarning, FileX2, Files } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ContractsTable } from "@/components/hr/contracts-table"
import { contractState, contracts, employeeById } from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"

export const metadata: Metadata = { title: "Contracts" }

export default function ContractsPage() {
  const rows = contracts.map((c) => {
    const e = employeeById(c.employeeId)!
    return {
      employeeId: e.id,
      name: e.name,
      designation: e.designation,
      href:
        e.kind === "Staff" ? `/admin/staff/${e.id}` : `/admin/trainers/${e.id}`,
      kind: c.kind,
      start: c.start,
      end: c.end,
      pay:
        e.payBasis === "Hourly"
          ? `${formatMoney(e.rate!)} / hour`
          : `${formatMoney(e.salary!)} / month`,
      state: contractState(c),
      documents: c.documents,
      missing: c.documents.filter((d) => !d.uploaded).length,
    }
  })
  return (
    <>
      <PageHeader
        title="Contracts & documents"
        description="Employment terms used by payroll, with signed copies and ID documents."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Contracts" value={String(rows.length)} icon={Files} />
        <StatCard
          label="Ending in 90 days"
          value={String(rows.filter((r) => r.state === "Ending soon").length)}
          icon={FileClock}
          tone="warning"
        />
        <StatCard
          label="Expired"
          value={String(rows.filter((r) => r.state === "Expired").length)}
          icon={FileX2}
          tone="danger"
        />
        <StatCard
          label="Missing documents"
          value={String(rows.reduce((n, r) => n + r.missing, 0))}
          icon={FileWarning}
          tone="ocean"
          hint={`${rows.filter((r) => r.missing).length} people`}
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <ContractsTable initial={rows} />
        </CardContent>
      </Card>
    </>
  )
}
