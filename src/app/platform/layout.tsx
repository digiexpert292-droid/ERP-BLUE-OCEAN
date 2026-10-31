import { PortalShell } from "@/components/layout/portal-shell"

// The product owner's console. It sits outside `[tenant]`: no institute, so the
// shell shows the product's own name and the full menu.
export default function Layout({ children }: LayoutProps<"/platform">) {
  return <PortalShell portal="platform">{children}</PortalShell>
}
