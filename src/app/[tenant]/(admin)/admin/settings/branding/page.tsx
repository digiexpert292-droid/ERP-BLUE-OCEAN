import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BrandingForm } from "@/components/settings/branding-form"
import { getTenant } from "@/lib/tenant-server"

export const metadata: Metadata = { title: "Branding" }

export default async function BrandingPage({
  params,
}: PageProps<"/[tenant]/admin/settings/branding">) {
  const { branding, settings } = await getTenant(params)
  return (
    <>
      <PageHeader
        title="Branding"
        description="Your name, logo and accent colour across the portal and documents."
      />
      <BrandingForm
        initial={{
          displayName: branding.displayName,
          wordmark: branding.wordmark,
          tagline: branding.tagline,
          subline: branding.subline,
          legalName: branding.legalName,
          accent: branding.accent,
          logo: branding.logo,
          address: settings.address,
        }}
      />
    </>
  )
}
