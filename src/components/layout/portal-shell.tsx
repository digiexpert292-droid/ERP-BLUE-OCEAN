import { Suspense } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { IdleLogout } from "@/components/layout/idle-logout"
import { DemoDataBanner } from "@/components/layout/demo-data-banner"
import { ModuleGate } from "@/components/layout/module-gate"
import { portalMeta, type Portal } from "@/lib/navigation"

// Sidebar and topbar read the URL, so the shell sits in one Suspense boundary.
// Menu pages know the URL at build time; the fallback only shows for unknown
// URLs (which then render the 404 page). The provider must be inside the same
// boundary: its mobile flag updates right after hydration, and a boundary that
// had not hydrated yet would then mismatch the server HTML.
export function PortalShell({
  portal,
  children,
}: {
  portal: Portal
  children: React.ReactNode
}) {
  return (
    <Suspense fallback={<div className="min-h-svh w-full bg-muted/40" />}>
      <SidebarProvider>
        <AppSidebar portal={portal} />
        <SidebarInset className="min-w-0 bg-muted/40 dark:bg-background">
          <AppTopbar portal={portal} />
          <div className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6">
            <DemoDataBanner />
            <ModuleGate homeHref={portalMeta[portal].home}>
              {children}
            </ModuleGate>
          </div>
        </SidebarInset>
        <IdleLogout />
      </SidebarProvider>
    </Suspense>
  )
}
