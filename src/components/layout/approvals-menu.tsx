"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Inbox } from "lucide-react"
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
import { pendingApprovals } from "@/lib/search/approvals-action"
import type { InboxGroup } from "@/lib/search-rules"

/** Topbar inbox: pending approvals from every module the institute has. */
export function ApprovalsMenu() {
  const [data, setData] = useState<{ groups: InboxGroup[]; total: number }>({
    groups: [],
    total: 0,
  })

  useEffect(() => {
    let live = true
    pendingApprovals().then((d) => live && setData(d))
    return () => {
      live = false
    }
  }, [])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={`Approvals (${data.total} waiting)`}
          />
        }
      >
        <Inbox />
        {data.total > 0 && (
          <span className="absolute end-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-warning px-1 text-[10px] font-semibold text-white">
            {data.total > 99 ? "99+" : data.total}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">
              Approvals
            </span>
            <span className="text-xs text-muted-foreground">
              {data.total} waiting
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        {data.groups.map((g) => (
          <DropdownMenuGroup key={g.area}>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs">{g.area}</DropdownMenuLabel>
            {g.items.map((i) => (
              <DropdownMenuItem
                key={i.label}
                className="justify-between"
                render={<Link href={i.href} />}
              >
                {i.label}
                <span className="rounded-full bg-muted px-2 text-xs font-semibold tabular-nums">
                  {i.count}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
        {!data.groups.length && (
          <p className="px-2 py-3 text-center text-sm text-muted-foreground">
            Nothing waiting on you.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
