import type { Metadata } from "next"
import { Suspense } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ScholarshipsManager } from "@/components/finance/scholarships-manager"
import { SiblingPolicy } from "@/components/finance/sibling-policy"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  getSiblingPolicy,
  listFamilies,
  listScholarships,
  scholarshipStudents,
} from "@/server/modules/fees/scholarships"

export const metadata: Metadata = { title: "Scholarships" }

const tabs = [
  ["scholarships", "Scholarships"],
  ["siblings", "Sibling discount"],
] as const

async function Scholarships() {
  const ctx = await getContext()
  const [rows, students, canEdit] = await Promise.all([
    listScholarships(ctx),
    scholarshipStudents(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <ScholarshipsManager rows={rows} students={students} canEdit={canEdit} />
  )
}

async function Siblings() {
  const ctx = await getContext()
  const [policy, families, canEdit] = await Promise.all([
    getSiblingPolicy(ctx),
    listFamilies(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <SiblingPolicy initial={policy} families={families} canEdit={canEdit} />
  )
}

export default function ScholarshipsPage() {
  return (
    <>
      <PageHeader
        title="Scholarships"
        description="Scholarships and the sibling discount, applied as approved discounts when a student enrols."
      />
      <Tabs defaultValue="scholarships">
        <TabsList className="mb-4">
          {tabs.map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="px-3">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="scholarships">
          <Suspense fallback={<DetailSkeleton />}>
            <Scholarships />
          </Suspense>
        </TabsContent>
        <TabsContent value="siblings">
          <Suspense fallback={<DetailSkeleton />}>
            <Siblings />
          </Suspense>
        </TabsContent>
      </Tabs>
    </>
  )
}
