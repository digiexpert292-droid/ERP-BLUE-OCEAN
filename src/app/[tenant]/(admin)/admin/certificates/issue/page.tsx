import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { IssueCertificates } from "@/components/certificates/issue-certificates"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { issueView } from "@/server/modules/certificates/issue"

export const metadata: Metadata = { title: "Issue certificates" }

async function Content() {
  const ctx = await getContext()
  const [view, canIssue] = await Promise.all([
    issueView(ctx),
    canDo(ctx, "certificates", "full"),
  ])
  return <IssueCertificates {...view} canIssue={canIssue} />
}

export default function IssuePage() {
  return (
    <>
      <PageHeader
        title="Issue certificates"
        description="Pick a template and batch. Only students who meet the template's rules (results, attendance, fees) can be selected."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
