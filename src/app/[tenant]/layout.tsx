import type { Metadata } from "next"
import { TenantProvider } from "@/components/layout/tenant-provider"
import { getTenant } from "@/lib/tenant-server"
import { DEFAULT_TENANT, toClientTenant } from "@/lib/tenancy"

// Every institute lives under this segment; proxy.ts maps the sub-domain to it,
// so visible URLs stay /admin/…. Only the default institute is prerendered;
// others render on their first request. Unknown institutes get the 404 page.
export function generateStaticParams() {
  return [{ tenant: DEFAULT_TENANT }]
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[tenant]">): Promise<Metadata> {
  const { branding } = await getTenant(params)
  return {
    title: {
      default: branding.displayName,
      template: `%s · ${branding.displayName}`,
    },
    icons: { icon: branding.logo },
  }
}

export default async function TenantLayout({
  children,
  params,
}: LayoutProps<"/[tenant]">) {
  const tenant = await getTenant(params)
  return (
    <TenantProvider tenant={toClientTenant(tenant)}>{children}</TenantProvider>
  )
}
