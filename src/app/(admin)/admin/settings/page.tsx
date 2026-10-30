import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { InstituteForm } from "@/components/settings/settings-forms"

export const metadata: Metadata = { title: "Institute settings" }

export default function InstituteSettingsPage() {
  return (
    <>
      <PageHeader
        title="Institute"
        description="Name, contact details and campus-wide rules."
      />
      <InstituteForm
        initial={{
          name: "Blue Ocean Campus",
          legalName: "Blue Ocean International Qualifications",
          address: "G.T. Road, Gujranwala, Punjab, Pakistan",
          phone: "+92 300 0000000",
          email: "info@studyblueocean.com",
          website: "https://studyblueocean.com",
          portal: "https://campus.studyblueocean.com",
          timeZone: "Asia/Karachi",
          studentIdPrefix: "BO-",
          attendanceLimit: "75",
          idleMinutes: "15",
          staff2fa: true,
        }}
      />
    </>
  )
}
