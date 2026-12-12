import { Clock } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"

/** An HR screen that is not built yet (recruitment, onboarding, appraisals). */
export function ComingLater({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState
        icon={Clock}
        title="Coming later"
        description="This screen is planned for a later release. Staff records, contracts, attendance, leave and payroll are ready to use now."
      />
    </>
  )
}
