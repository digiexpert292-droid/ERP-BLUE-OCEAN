import type { Metadata } from "next"
import { Suspense } from "react"
import { AiProvider } from "@/components/ai/ai-provider"
import { TenantProvider } from "@/components/layout/tenant-provider"
import { getInstitute, getTenant } from "@/lib/tenant-server"
import { DEFAULT_TENANT, toClientTenant } from "@/lib/tenancy"

// Every institute lives under this segment; proxy.ts maps the sub-domain to it,
// so visible URLs stay /admin/…. Only the default institute is prerendered;
// others render on their first request. Unknown institutes get the 404 page.
export function generateStaticParams() {
  return [{ tenant: DEFAULT_TENANT }]
}

// The system runs for one institute, so the title and icon come from it
// directly (cached) instead of the URL; metadata no longer blocks the route.
export async function generateMetadata(): Promise<Metadata> {
  const { branding } = await getInstitute()
  return {
    title: {
      default: branding.displayName,
      template: `%s · ${branding.displayName}`,
    },
    icons: { icon: branding.logo },
  }
}

// The institute comes from the URL, so it is read inside a Suspense boundary.
// Outside one, the shell Next.js rebuilds after a save (updateTag) treats the
// slug as unknown and the whole page fails with a 500.
export default function TenantLayout({
  children,
  params,
}: LayoutProps<"/[tenant]">) {
  return (
    <Suspense fallback={<div className="min-h-svh w-full bg-muted/40" />}>
      <TenantRoot params={params}>{children}</TenantRoot>
    </Suspense>
  )
}

async function TenantRoot({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ tenant: string }>
}) {
  const tenant = await getTenant(params)
  return (
    <TenantProvider tenant={toClientTenant(tenant)}>
      <AiProvider>{children}</AiProvider>
    </TenantProvider>
  )
}
