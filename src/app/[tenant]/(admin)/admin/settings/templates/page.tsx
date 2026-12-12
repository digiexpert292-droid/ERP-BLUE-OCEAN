import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { TemplatesEditor } from "@/components/communication/templates-editor"
import { sampleValues } from "@/lib/comms-rules"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { EmptyState } from "@/components/shared/empty-state"
import { listTemplates } from "@/server/modules/comms/templates"

export const metadata: Metadata = { title: "Message templates" }

async function Content() {
  const ctx = await getContext()
  if (!(await canDo(ctx, "settings", "full")))
    return (
      <EmptyState
        title="No access"
        description="Only people who manage settings can edit templates."
      />
    )
  return (
    <TemplatesEditor initial={await listTemplates(ctx)} sample={sampleValues} />
  )
}

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Message templates"
        description="Wording for automatic emails, SMS and WhatsApp messages. Variables are filled in when each message is sent."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
