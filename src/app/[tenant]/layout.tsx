import { getTenant } from "@/lib/tenant-server"
import { DEFAULT_TENANT } from "@/lib/tenancy"

// Every institute lives under this segment; proxy.ts maps the sub-domain to it,
// so visible URLs stay /admin/…. Only the default institute is prerendered;
// others render on their first request. Unknown institutes get the 404 page.
export function generateStaticParams() {
  return [{ tenant: DEFAULT_TENANT }]
}

export default async function TenantLayout({
  children,
  params,
}: LayoutProps<"/[tenant]">) {
  await getTenant(params)
  return children
}
