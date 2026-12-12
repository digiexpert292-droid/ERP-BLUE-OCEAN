"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { UserMenu } from "@/components/layout/user-menu"
import {
  findActiveHref,
  navigation,
  portalMeta,
  type NavItem,
  type Portal,
} from "@/lib/navigation"
import { filterNav } from "@/lib/nav-filter"
import { portalPath } from "@/lib/tenancy"
import {
  TenantLogo,
  TenantText,
  useOptionalTenant,
} from "@/components/layout/tenant-provider"

export function AppSidebar({ portal }: { portal: Portal }) {
  const pathname = portalPath(usePathname())
  const activeHref = findActiveHref(portal, pathname)
  // The platform console has no institute: it shows its whole menu.
  const tenant = useOptionalTenant()
  const groups = tenant
    ? filterNav(navigation[portal], new Set(tenant.modules), tenant.type)
    : navigation[portal]
  const meta = portalMeta[portal]
  // The mobile drawer stays open after navigation unless closed explicitly.
  const { setOpenMobile } = useSidebar()
  const closeMobile = () => setOpenMobile(false)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="hover:bg-transparent active:bg-transparent"
              render={<Link href={meta.home} onClick={closeMobile} />}
            >
              <TenantLogo
                size={32}
                className="size-8 shrink-0 rounded-md bg-white object-contain p-0.5"
              />
              <div className="grid leading-tight">
                <span className="font-display text-sm font-bold tracking-wide text-white">
                  <TenantText field="wordmark" />
                </span>
                <span className="text-[10px] font-medium tracking-[0.2em] text-wave-400 uppercase">
                  {meta.label} portal
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="py-2">
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="text-[11px] tracking-wider text-sidebar-foreground/50 uppercase">
              {group.label}
            </SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) =>
                item.items ? (
                  <CollapsibleNavItem
                    key={item.title}
                    item={item}
                    activeHref={activeHref}
                  />
                ) : (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={activeHref === item.href}
                      render={<Link href={item.href} onClick={closeMobile} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ),
              )}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <UserMenu portal={portal} variant="sidebar" />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function CollapsibleNavItem({
  item,
  activeHref,
}: {
  item: NavItem
  activeHref?: string
}) {
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar()
  const childActive = item.items!.some((c) => c.href === activeHref)
  // Opens by itself when one of its pages becomes active; the person can
  // still open or close it by hand.
  const [open, setGroupOpen] = useState(childActive)
  const [wasActive, setWasActive] = useState(childActive)
  if (childActive !== wasActive) {
    setWasActive(childActive)
    if (childActive) setGroupOpen(true)
  }

  // In icon-only mode the sub-menu is hidden, so a click opens the sidebar instead.
  if (state === "collapsed" && !isMobile) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          tooltip={item.title}
          isActive={childActive}
          onClick={() => setOpen(true)}
        >
          <item.icon />
          <span>{item.title}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setGroupOpen}
      className="group/collapsible"
      render={<SidebarMenuItem />}
    >
      <CollapsibleTrigger
        render={
          <SidebarMenuButton
            tooltip={item.title}
            isActive={childActive && !isMobile}
          />
        }
      >
        <item.icon />
        <span>{item.title}</span>
        <ChevronRight className="ms-auto transition-transform duration-200 group-data-[open]/collapsible:rotate-90 rtl:rotate-180 rtl:group-data-[open]/collapsible:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {item.items!.map((sub) => (
            <SidebarMenuSubItem key={sub.href}>
              <SidebarMenuSubButton
                isActive={activeHref === sub.href}
                render={
                  <Link href={sub.href} onClick={() => setOpenMobile(false)} />
                }
              >
                <span>{sub.title}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}
