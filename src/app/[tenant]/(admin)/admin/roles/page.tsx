import type { Metadata } from "next"
import { RolesManager } from "@/components/access/roles-manager"

export const metadata: Metadata = { title: "Roles & permissions" }

export default function RolesPage() {
  return <RolesManager />
}
