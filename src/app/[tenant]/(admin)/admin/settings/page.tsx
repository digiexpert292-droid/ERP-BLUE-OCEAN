import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { InstituteForm } from "@/components/settings/settings-forms"
import { getTenant } from "@/lib/tenant-server"

export const metadata: Metadata = { title: "Institute settings" }

export default async function InstituteSettingsPage({
  params,
}: PageProps<"/[tenant]/admin/settings">) {
  const { branding, settings } = await getTenant(params)
  return (
    <>
      <PageHeader
        title="Institute"
        description="Name, contact details and campus-wide rules."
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
          timeZone: settings.timeZone,
          studentIdPrefix: settings.studentIdPrefix,
          attendanceLimit: "75",
          idleMinutes: "15",
          staff2fa: true,
        }}
      />
    </>
  )
}
