import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { EnrolmentWizard } from "@/components/academics/enrolment-wizard"
import { getContext } from "@/server/context/context"
import { enrolmentChoices } from "@/server/modules/enrolments/enrolments"

export const metadata: Metadata = { title: "New enrolment" }

async function Wizard({
  searchParams,
}: {
  searchParams: Promise<{
    student?: string | string[]
    batch?: string | string[]
  }>
}) {
  const { student, batch } = await searchParams
  return (
    <EnrolmentWizard
      // Opened for another batch or student: start again with that choice.
      key={`${student ?? ""}:${batch ?? ""}`}
      choices={await enrolmentChoices(await getContext())}
      studentId={typeof student === "string" ? student : undefined}
      batchId={typeof batch === "string" ? batch : undefined}
    />
  )
}

export default function NewEnrolmentPage({
  searchParams,
}: {
  searchParams: Promise<{
    student?: string | string[]
    batch?: string | string[]
  }>
}) {
  return (
    <>
      <BackButton href="/admin/enrolments" label="Enrolments" />
      <PageHeader
        className="mt-2"
        title="New enrolment"
        description="Student → course → batch → fee plan. The invoice and its instalments are created with the enrolment."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Wizard searchParams={searchParams} />
      </Suspense>
    </>
  )
}
