import { PortalShell } from "@/components/layout/portal-shell"

export default function Layout({ children }: LayoutProps<"/[tenant]/student">) {
  return <PortalShell portal="student">{children}</PortalShell>
}
