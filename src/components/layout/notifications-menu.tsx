"use client"

import Link from "next/link"
import { Bell } from "lucide-react"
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
import { notificationFeed } from "@/lib/mock/communication"
import { portalMeta, type Portal } from "@/lib/navigation"
import { cn } from "@/lib/utils"

export function NotificationsMenu({ portal }: { portal: Portal }) {
  // Same feed as the notifications page; the newest four show in the menu.
  const all = notificationFeed[portal]
  const items = all.slice(0, 4)
  const unread = all.filter((n) => n.unread).length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={`Notifications (${unread} unread)`}
          />
        }
      >
        <Bell />
        {unread > 0 && (
          <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-semibold text-white">
            {unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">
              Notifications
            </span>
            <span className="text-xs text-muted-foreground">
              {unread} unread
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {items.map((n) => (
            <DropdownMenuItem key={n.id} className="items-start gap-3 py-2">
              <span
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  n.unread ? "bg-ocean-500" : "bg-transparent",
                )}
              />
              <div className="grid gap-0.5">
                <p className="text-sm leading-snug">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.detail}</p>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="justify-center text-ocean-500"
          render={<Link href={`${portalMeta[portal].home}/notifications`} />}
        >
          View all
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
