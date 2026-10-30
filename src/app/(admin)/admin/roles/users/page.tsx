import type { Metadata } from "next"
import { UserAccessManager } from "@/components/access/user-access-manager"

export const metadata: Metadata = { title: "User access" }

export default function UserAccessPage() {
  return <UserAccessManager />
}
