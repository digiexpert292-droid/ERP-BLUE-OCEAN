"use client"

import Link from "next/link"
import { Fragment } from "react"
import { usePathname } from "next/navigation"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { AssistantPanel } from "@/components/ai/assistant-panel"
import { ApprovalsMenu } from "@/components/layout/approvals-menu"
import { CampusSwitcher } from "@/components/layout/campus-switcher"
import { CommandPalette } from "@/components/layout/command-palette"
import { NotificationsMenu } from "@/components/layout/notifications-menu"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { UserMenu } from "@/components/layout/user-menu"
import type { MyNotifications } from "@/lib/comms-rules"
import { findNavTrail, portalMeta, type Portal } from "@/lib/navigation"
import { portalPath } from "@/lib/tenancy"

export function AppTopbar({
  portal,
  notifications,
}: {
  portal: Portal
  notifications: MyNotifications
}) {
  const pathname = portalPath(usePathname())
  const trail = findNavTrail(portal, pathname)
  const meta = portalMeta[portal]

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-4">
      <SidebarTrigger className="-ms-1" />
      <Separator orientation="vertical" className="me-1 data-vertical:h-5" />

      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          <BreadcrumbItem className="hidden sm:inline-flex">
            <BreadcrumbLink render={<Link href={meta.home} />}>
              {meta.label}
            </BreadcrumbLink>
          </BreadcrumbItem>
          {trail.map((link, i) => (
            <Fragment key={link.href + i}>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem
                className={
                  i < trail.length - 1 ? "hidden md:inline-flex" : "min-w-0"
                }
              >
                {i === trail.length - 1 ? (
                  <BreadcrumbPage className="truncate font-medium">
                    {link.title}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link href={link.href} />}>
                    {link.title}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ms-auto flex items-center gap-1 sm:gap-1.5">
        <CommandPalette />
        {(portal === "admin" || portal === "trainer") && (
          <AssistantPanel screen={trail.at(-1)?.title ?? meta.label} />
        )}
        <CampusSwitcher />
        <ThemeToggle />
        {portal === "admin" && <ApprovalsMenu />}
        <NotificationsMenu
          portal={portal}
          items={notifications.items}
          unread={notifications.unread}
        />
        <UserMenu portal={portal} variant="topbar" />
      </div>
    </header>
  )
}
