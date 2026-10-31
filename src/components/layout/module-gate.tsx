"use client"

import { usePathname } from "next/navigation"
import { useOptionalTenant } from "@/components/layout/tenant-provider"
import { LockedModule } from "@/components/shared/locked-module"
import { moduleDefs, moduleForPath } from "@/lib/modules"
import { portalPath } from "@/lib/tenancy"

/**
 * Replaces a page with the "not in your plan" screen when its module is off for
 * this institute (a typed URL bypasses the menu). Real enforcement happens again
 * on the server once the API exists.
 */
export function ModuleGate({
  homeHref,
  children,
}: {
  homeHref: string
  children: React.ReactNode
}) {
  const path = portalPath(usePathname())
  const tenant = useOptionalTenant()
  const id = tenant && moduleForPath(path)
  if (id && !tenant.modules.includes(id)) {
    const name = moduleDefs.find((m) => m.id === id)?.name ?? "This module"
    return <LockedModule moduleName={name} homeHref={homeHref} />
  }
  return <>{children}</>
}
