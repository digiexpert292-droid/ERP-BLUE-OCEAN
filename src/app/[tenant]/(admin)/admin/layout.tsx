import { PortalShell } from "@/components/layout/portal-shell"

export default function Layout({ children }: LayoutProps<"/[tenant]/admin">) {
  return <PortalShell portal="admin">{children}</PortalShell>
}
