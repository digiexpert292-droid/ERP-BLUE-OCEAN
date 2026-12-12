import type { Metadata } from "next"
import { Suspense } from "react"
import { AuditLogView } from "@/components/access/audit-log-view"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { getContext } from "@/server/context/context"
import { listAuditLog, listLogins } from "@/server/modules/access/audit"

export const metadata: Metadata = { title: "Audit log & logins" }

async function AuditLog() {
  const ctx = await getContext()
  const [audit, logins] = await Promise.all([
    listAuditLog(ctx),
    listLogins(ctx),
  ])
  return <AuditLogView audit={audit} logins={logins} />
}

export default function AuditLogPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <AuditLog />
    </Suspense>
  )
}
