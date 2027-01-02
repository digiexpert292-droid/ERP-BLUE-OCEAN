import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StaffDocuments } from "@/components/hr/staff-documents"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { documentOwners, staffDocuments } from "@/server/modules/hr/home"

export const metadata: Metadata = { title: "Staff documents" }

async function Documents() {
  const ctx = await getContext()
  const [rows, people, canEdit, canDelete] = await Promise.all([
    staffDocuments(ctx),
    documentOwners(ctx),
    canDo(ctx, "staff", "full"),
    canAdminDelete(ctx, "staff"),
  ])
  return (
    <StaffDocuments
      rows={rows}
      people={people}
      canEdit={canEdit}
      canDelete={canDelete}
    />
  )
}

export default function StaffDocumentsPage() {
  return (
    <>
      <PageHeader
        title="Staff documents"
        description="CNIC, degrees, police verification and other papers for every employee."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Documents />
      </Suspense>
    </>
  )
}
