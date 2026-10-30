import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { EnrolmentWizard } from "@/components/academics/enrolment-wizard"
import { batchById } from "@/lib/mock/academics"
import { feePlans, nextInvoiceNumber } from "@/lib/mock/finance"
import { students } from "@/lib/mock/people"

export const metadata: Metadata = { title: "New enrolment" }

export default function NewEnrolmentPage() {
  return (
    <>
      <BackButton href="/admin/enrolments" label="Enrolments" />
      <PageHeader
        className="mt-2"
        title="New enrolment"
        description="Student → course → batch → fee plan. The invoice is created from the course fee plan."
      />
      <EnrolmentWizard
        students={students.map((s) => ({
          id: s.id,
          name: s.name,
          sub: batchById(s.batchId).code,
        }))}
        feePlans={feePlans}
        invoiceNumber={nextInvoiceNumber()}
      />
    </>
  )
}
