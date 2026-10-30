"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronsUpDown, LogOut, Settings, UserRound } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useSessionUser } from "@/hooks/use-session-user"
import { portalMeta, type Portal } from "@/lib/navigation"
import { roles } from "@/lib/rbac"
import { endSession } from "@/lib/session"
import { initials } from "@/lib/format"

type UserMenuProps = { portal: Portal; variant: "sidebar" | "topbar" }

export function UserMenu({ portal, variant }: UserMenuProps) {
  const router = useRouter()
  const sessionUser = useSessionUser()
  const { home } = portalMeta[portal]
  // Falls back to the portal's sample user before the session cookie is read.
  const user = sessionUser
    ? {
        name: sessionUser.name,
        email: sessionUser.email,
        role: roles.find((r) => r.key === sessionUser.role)!.label,
      }
    : portalMeta[portal].user

  function signOut() {
    endSession()
    router.push("/login")
  }

  const avatar = (
    <Avatar className={variant === "sidebar" ? "size-8 rounded-lg" : "size-8"}>
      <AvatarFallback className="bg-wave-400 font-semibold text-navy-950">
        {initials(user.name)}
      </AvatarFallback>
    </Avatar>
  )

  const content = (
    <DropdownMenuContent
      align="end"
      side={variant === "sidebar" ? "right" : "bottom"}
      className="w-60"
    >
      <DropdownMenuGroup>
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium text-foreground">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      {portal !== "student" && (
        <>
          <DropdownMenuGroup>
            {portal === "trainer" ? (
              <DropdownMenuItem render={<Link href={`${home}/profile`} />}>
                <UserRound /> My profile
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem render={<Link href="/admin/settings" />}>
                <Settings /> Settings
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuItem variant="destructive" onClick={signOut}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  )

  if (variant === "topbar") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label="Account"
            />
          }
        >
          {avatar}
        </DropdownMenuTrigger>
        {content}
      </DropdownMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
            {avatar}
            <div className="grid flex-1 text-left leading-tight">
              <span className="truncate text-sm font-medium text-white">
                {user.name}
              </span>
              <span className="truncate text-xs">{user.role}</span>
            </div>
            <ChevronsUpDown className="ml-auto size-4" />
          </DropdownMenuTrigger>
          {content}
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
