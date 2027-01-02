import { Suspense } from "react"
import { headers } from "next/headers"
import { forbidden } from "next/navigation"
import { after } from "next/server"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { BottomNav } from "@/components/layout/bottom-nav"
import { IdleLogout } from "@/components/layout/idle-logout"
import { ModuleGate } from "@/components/layout/module-gate"
import { ViewerProvider } from "@/components/layout/viewer-provider"
import { portalMeta, type Portal } from "@/lib/navigation"
import { permissionForPath, VISIBLE_PATH_HEADER } from "@/lib/nav-permissions"
import type { ModuleKey } from "@/lib/rbac"
import { cn } from "@/lib/utils"
import { requirePortal } from "@/server/auth/viewer"
import { getContext } from "@/server/context/context"
import { blockedModules } from "@/server/guards/guards"
import { sweepOnVisit } from "@/server/jobs/sweep"
import { myNotifications } from "@/server/modules/comms/notifications"

// The shell reads the session (and the sidebar reads the URL), so it sits in one
// Suspense boundary. The provider must be inside the same boundary: its mobile
// flag updates right after hydration, and a boundary that had not hydrated yet
// would then mismatch the server HTML.
export function PortalShell({
  portal,
  children,
}: {
  portal: Portal
  children: React.ReactNode
}) {
  return (
    <Suspense fallback={<div className="min-h-svh w-full bg-muted/40" />}>
      <SignedInShell portal={portal}>{children}</SignedInShell>
    </Suspense>
  )
}

/** Signed out → sign-in; another role's portal → the person's own home. */
async function SignedInShell({
  portal,
  children,
}: {
  portal: Portal
  children: React.ReactNode
}) {
  const signedIn = await requirePortal(portal)
  const { name, email, role } = signedIn
  const ctx = portal === "platform" ? null : await getContext()
  const [notifications, blocked] = ctx
    ? await Promise.all([
        myNotifications(ctx, { limit: 4 }),
        // Only the staff portal's menu follows the permission matrix.
        portal === "admin" ? blockedModules(ctx) : ([] as ModuleKey[]),
      ])
    : [{ items: [], unread: 0 }, []]
  // A typed URL to a screen the role has no access to gets the 403 page, so
  // the page under it never renders or sends its data.
  if (portal === "admin") {
    const path = (await headers()).get(VISIBLE_PATH_HEADER) ?? ""
    const needed = permissionForPath(path)
    if (needed && blocked.includes(needed)) forbidden()
  }
  // Scheduled announcements and daily reminders, once the page is sent.
  if (ctx) after(() => sweepOnVisit(ctx.tenantId))
  const roleLabel =
    signedIn.kind === "institute" ? signedIn.roleLabel : undefined
  const hasBottomNav = portal === "student" || portal === "parent"
  return (
    <ViewerProvider viewer={{ name, email, role, roleLabel, blocked }}>
      <SidebarProvider>
        <AppSidebar portal={portal} />
        <SidebarInset className="min-w-0 bg-muted/40 dark:bg-background">
          <AppTopbar portal={portal} notifications={notifications} />
          <div
            className={cn(
              "mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6",
              hasBottomNav && "pb-24 md:pb-6",
            )}
          >
            <ModuleGate homeHref={portalMeta[portal].home}>
              {children}
            </ModuleGate>
          </div>
        </SidebarInset>
        {hasBottomNav && <BottomNav portal={portal} />}
        <IdleLogout />
      </SidebarProvider>
    </ViewerProvider>
  )
}
