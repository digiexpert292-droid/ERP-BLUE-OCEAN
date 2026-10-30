import { PortalShell } from "@/components/layout/portal-shell"

export default function Layout({ children }: LayoutProps<"/trainer">) {
  return <PortalShell portal="trainer">{children}</PortalShell>
}
