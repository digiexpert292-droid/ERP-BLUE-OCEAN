import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AcademicYearForm } from "@/components/settings/settings-forms"
import { intakes } from "@/lib/mock/academics"
import { holidays } from "@/lib/mock/calendar"

export const metadata: Metadata = { title: "Academic year" }

export default function AcademicYearPage() {
  return (
    <>
      <PageHeader
        title="Academic year"
        description="Intakes, public holidays and working hours."
      />
      <AcademicYearForm
        intakes={intakes.map((i) => ({
          name: i.name,
          start: i.start,
          end: i.end,
          status: i.status,
        }))}
        initialHolidays={holidays}
      />
    </>
  )
}
