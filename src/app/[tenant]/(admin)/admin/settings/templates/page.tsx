import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TemplatesEditor } from "@/components/communication/templates-editor"
import { sampleValues, templates } from "@/lib/mock/communication"

export const metadata: Metadata = { title: "Message templates" }

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Message templates"
        description="Wording for automatic emails, SMS and WhatsApp messages. Variables are filled in when each message is sent."
      />
      <TemplatesEditor initial={templates} sample={sampleValues} />
    </>
  )
}
