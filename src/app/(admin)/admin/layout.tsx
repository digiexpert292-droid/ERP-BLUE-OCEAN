import { PortalShell } from "@/components/layout/portal-shell"

export default function Layout({ children }: LayoutProps<"/admin">) {
  return <PortalShell portal="admin">{children}</PortalShell>
}
