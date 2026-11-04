import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { StructureEditor } from "@/components/settings/structure-editor"
import { getTenant } from "@/lib/tenant-server"

export const metadata: Metadata = { title: "Academic structure" }

export default async function StructurePage({
  params,
}: PageProps<"/[tenant]/admin/settings/structure">) {
  const { type } = await getTenant(params)
  return (
    <>
      <PageHeader
        title="Academic structure"
        description="How teaching is organised, from the top level down."
      />
      <div className="max-w-2xl">
        <StructureEditor type={type} />
      </div>
    </>
  )
}
