import type { Metadata } from "next"
import { Suspense } from "react"
import { AiSettings } from "@/components/ai/ai-settings"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { getContext } from "@/server/context/context"
import { canDo, requirePermission } from "@/server/guards/guards"

export const metadata: Metadata = { title: "AI settings" }

async function Settings() {
  const ctx = await getContext()
  await requirePermission(ctx, "settings", "view")
  return <AiSettings canEdit={await canDo(ctx, "settings", "full")} />
}

export default function AiSettingsPage() {
  return (
    <>
      <PageHeader
        title="AI"
        description="Credits, usage and which AI features your staff and students see. Every AI answer is a suggestion a person checks before using."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Settings />
      </Suspense>
    </>
  )
}
