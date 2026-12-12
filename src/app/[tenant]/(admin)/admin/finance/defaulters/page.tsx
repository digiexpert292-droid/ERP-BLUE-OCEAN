import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { Defaulters } from "@/components/finance/defaulters"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { defaulterRule, listDues } from "@/server/modules/fees/dues"

export const metadata: Metadata = { title: "Defaulters" }

async function List() {
  const ctx = await getContext()
  const [dues, rule] = await Promise.all([
    listDues(ctx, { status: "Overdue" }),
    defaulterRule(ctx),
  ])
  return <Defaulters dues={dues} today={campusToday()} initialRule={rule} />
}

export default function DefaultersPage() {
  return (
    <>
      <PageHeader
        title="Defaulters"
        description="Students behind on fees. Change the rule to widen or narrow the list."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <List />
      </Suspense>
    </>
  )
}
