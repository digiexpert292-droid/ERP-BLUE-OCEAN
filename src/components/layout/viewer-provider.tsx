"use client"

import { createContext, useContext } from "react"
import type { ModuleKey } from "@/lib/rbac"
import type { SessionRole } from "@/lib/session"

/** What the browser needs to know about the signed-in person. */
export type ShellViewer = {
  name: string
  email: string
  role: SessionRole
  /** Their role's own name (a custom role's, too). */
  roleLabel?: string
  /** Permission rows they have no access to; their menus are hidden. */
  blocked?: ModuleKey[]
}

const ViewerContext = createContext<ShellViewer | null>(null)

/** Fed by the portal shell after the server has checked the session. */
export function ViewerProvider({
  viewer,
  children,
}: {
  viewer: ShellViewer
  children: React.ReactNode
}) {
  return <ViewerContext value={viewer}>{children}</ViewerContext>
}

/** The signed-in person, or null outside a portal. */
export function useViewer(): ShellViewer | null {
  return useContext(ViewerContext)
}
