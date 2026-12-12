import { notFound } from "next/navigation"
import { hasModule } from "@/lib/modules"
import { getTenant } from "@/lib/tenant-server"

/**
 * The institute, if it collects fees; otherwise the 404 page. Called by the
 * layout and every page under /pay, because a page renders alongside its
 * layout and would otherwise still send its content.
 */
export async function feesTenant(params: Promise<{ tenant: string }>) {
  const tenant = await getTenant(params)
  if (!hasModule(tenant, "fees")) notFound()
  return tenant
}
