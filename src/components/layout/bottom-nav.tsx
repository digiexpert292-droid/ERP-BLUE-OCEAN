"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu } from "lucide-react"
import { useSidebar } from "@/components/ui/sidebar"
import { useOptionalTenant } from "@/components/layout/tenant-provider"
import { filterNav } from "@/lib/nav-filter"
import {
  findActiveHref,
  navigation,
  type NavItem,
  type Portal,
} from "@/lib/navigation"
import { portalPath } from "@/lib/tenancy"
import { cn } from "@/lib/utils"

/** The four everyday screens per portal; "More" opens the full menu. */
const quickLinks: Partial<Record<Portal, string[]>> = {
  student: [
    "/student",
    "/student/timetable",
    "/student/assignments",
    "/student/results",
  ],
  parent: ["/parent", "/parent/attendance", "/parent/results", "/parent/fees"],
}

/** Phone-only bottom bar for the student and parent portals. */
export function BottomNav({ portal }: { portal: Portal }) {
  const pathname = portalPath(usePathname())
  const tenant = useOptionalTenant()
  const { setOpenMobile } = useSidebar()
  const wanted = quickLinks[portal]
  if (!wanted) return null

  const groups = tenant
    ? filterNav(navigation[portal], new Set(tenant.modules), tenant.type)
    : navigation[portal]
  const items = groups.flatMap((g) => g.items)
  const links = wanted
    .map((href) => items.find((i) => i.href === href))
    .filter((i): i is NavItem => !!i)
  const active = findActiveHref(portal, pathname)

  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-30 grid border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      style={{ gridTemplateColumns: `repeat(${links.length + 1}, 1fr)` }}
    >
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={active === l.href ? "page" : undefined}
          className={cn(
            "flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground",
            active === l.href &&
              "font-semibold text-ocean-600 dark:text-wave-400",
          )}
        >
          <l.icon className="size-5" />
          {l.title}
        </Link>
      ))}
      <button
        type="button"
        onClick={() => setOpenMobile(true)}
        className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground"
      >
        <Menu className="size-5" />
        More
      </button>
    </nav>
  )
}
