import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TerminologyForm } from "@/components/settings/terminology-form"
import { termOverridesFor } from "@/lib/mock/setup"
import { getTenant } from "@/lib/tenant-server"

export const metadata: Metadata = { title: "Terminology" }

export default async function TerminologyPage({
  params,
}: PageProps<"/[tenant]/admin/settings/terminology">) {
  const tenant = await getTenant(params)
  return (
    <>
      <PageHeader
        title="Terminology"
        description="The words your staff and students see: Teacher or Trainer, Section or Batch."
      />
      <TerminologyForm
        type={tenant.type}
        initial={termOverridesFor(tenant.slug)}
      />
    </>
  )
}
