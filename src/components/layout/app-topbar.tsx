"use client"

import Link from "next/link"
import { Fragment } from "react"
import { usePathname } from "next/navigation"
import { Search } from "lucide-react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { CampusSwitcher } from "@/components/layout/campus-switcher"
import { NotificationsMenu } from "@/components/layout/notifications-menu"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { TimeZoneSelect } from "@/components/layout/time-zone-select"
import { UserMenu } from "@/components/layout/user-menu"
import { findNavTrail, portalMeta, type Portal } from "@/lib/navigation"
import { portalPath } from "@/lib/tenancy"

export function AppTopbar({ portal }: { portal: Portal }) {
  const pathname = portalPath(usePathname())
  const trail = findNavTrail(portal, pathname)
  const meta = portalMeta[portal]

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 data-vertical:h-5" />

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

      <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
        <div className="relative hidden lg:block">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search students, batches…"
            aria-label="Search"
            className="h-8 w-64 pr-12 pl-8"
          />
          <Kbd className="absolute top-1/2 right-2 -translate-y-1/2">
            Ctrl K
          </Kbd>
        </div>
        <CampusSwitcher />
        <TimeZoneSelect />
        <ThemeToggle />
        <NotificationsMenu portal={portal} />
        <UserMenu portal={portal} variant="topbar" />
      </div>
    </header>
  )
}
