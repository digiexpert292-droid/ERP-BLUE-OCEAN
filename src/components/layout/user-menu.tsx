"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronsUpDown,
  KeyRound,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react"
import { ChangePasswordDialog } from "@/components/auth/change-password-dialog"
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
import { useViewer } from "@/components/layout/viewer-provider"
import { portalMeta, type Portal } from "@/lib/navigation"
import { authClient } from "@/lib/auth-client"
import { platformRoles, roles } from "@/lib/rbac"
import { initials } from "@/lib/format"

type UserMenuProps = { portal: Portal; variant: "sidebar" | "topbar" }

export function UserMenu({ portal, variant }: UserMenuProps) {
  const router = useRouter()
  const viewer = useViewer()
  const [changingPassword, setChangingPassword] = useState(false)
  const { home } = portalMeta[portal]
  const user = {
    name: viewer?.name ?? "",
    email: viewer?.email ?? "",
    role:
      viewer?.roleLabel ??
      [...roles, ...platformRoles].find((r) => r.key === viewer?.role)?.label ??
      "",
  }

  async function signOut() {
    await authClient.signOut()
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
      <DropdownMenuGroup>
        {portal === "trainer" && (
          <DropdownMenuItem render={<Link href={`${home}/profile`} />}>
            <UserRound /> My profile
          </DropdownMenuItem>
        )}
        {portal === "admin" && (
          <DropdownMenuItem render={<Link href="/admin/settings" />}>
            <Settings /> Settings
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => setChangingPassword(true)}>
          <KeyRound /> Change password
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onClick={signOut}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  )

  const passwordDialog = (
    <ChangePasswordDialog
      open={changingPassword}
      onOpenChange={setChangingPassword}
    />
  )

  if (variant === "topbar") {
    return (
      <>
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
        {passwordDialog}
      </>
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
            <ChevronsUpDown className="ms-auto size-4" />
          </DropdownMenuTrigger>
          {content}
        </DropdownMenu>
        {passwordDialog}
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
