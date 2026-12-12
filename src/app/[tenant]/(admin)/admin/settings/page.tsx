import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { InstituteForm } from "@/components/settings/settings-forms"
import { getTenant } from "@/lib/tenant-server"

export const metadata: Metadata = { title: "Institute settings" }

async function InstituteSettingsPageContent({
  params,
}: PageProps<"/[tenant]/admin/settings">) {
  const { branding, settings } = await getTenant(params)
  return (
    <>
      <PageHeader
        title="Institute"
        description="Name, contact details and student ID prefix."
      />
      <InstituteForm
        initial={{
          name: branding.displayName,
          legalName: branding.legalName,
          address: settings.address,
          phone: settings.phone,
          email: settings.supportEmail,
          website: settings.website,
          portal: settings.portalUrl,
          studentIdPrefix: settings.studentIdPrefix,
          bankTitle: settings.bank?.title ?? "",
          bankName: settings.bank?.bank ?? "",
          iban: settings.bank?.iban ?? "",
        }}
      />
    </>
  )
}

export default function InstituteSettingsPage(
  props: PageProps<"/[tenant]/admin/settings">,
) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <InstituteSettingsPageContent {...props} />
    </Suspense>
  )
}
