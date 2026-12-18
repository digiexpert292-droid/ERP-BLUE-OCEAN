import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { InstituteForm } from "@/components/settings/settings-forms"
import { DEFAULT_OFFICE } from "@/lib/hr-rules"
import { getTenant } from "@/lib/tenant-server"
import { getContext } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

export const metadata: Metadata = { title: "Institute settings" }

async function InstituteSettingsPageContent({
  params,
}: PageProps<"/[tenant]/admin/settings">) {
  await requirePermission(await getContext(), "settings", "view")
  const { branding, settings } = await getTenant(params)
  const office = settings.officeHours ?? DEFAULT_OFFICE
  return (
    <>
      <PageHeader
        title="Institute"
        description="Logo, name, contact details, student ID prefix and office hours."
      />
      <InstituteForm
        logo={branding.logo}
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
          officeStart: office.start,
          officeEnd: office.end,
          graceMinutes: String(office.graceMinutes),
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
