import type { Metadata } from "next"
import { AuditLogView } from "@/components/access/audit-log-view"

export const metadata: Metadata = { title: "Audit log & logins" }

export default function AuditLogPage() {
  return <AuditLogView />
}
