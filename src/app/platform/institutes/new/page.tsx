import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { NewInstituteWizard } from "@/components/platform/new-institute-wizard"
import { subdomainFor, tenants } from "@/lib/mock/tenants"

export const metadata: Metadata = { title: "New institute" }

export default function NewInstitutePage() {
  // Sub-domains and slugs already in use, so the wizard can suggest a free one.
  const taken = [
    ...new Set(tenants.flatMap((t) => [t.slug, subdomainFor(t.slug)])),
  ]
  return (
    <>
      <BackButton href="/platform/institutes" label="Institutes" />
      <PageHeader
        className="mt-2"
        title="New institute"
        description="Details → sub-domain → plan → campuses → first admin. The admin gets an invite by email."
      />
      <NewInstituteWizard taken={taken} />
    </>
  )
}
