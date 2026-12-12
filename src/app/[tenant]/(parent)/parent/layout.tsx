import { PortalShell } from "@/components/layout/portal-shell"

export default function Layout({ children }: LayoutProps<"/[tenant]/parent">) {
  return <PortalShell portal="parent">{children}</PortalShell>
}
