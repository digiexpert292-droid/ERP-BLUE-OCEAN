import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Landmark } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ChallansTable } from "@/components/finance/challans-table"
import type { BankDetails } from "@/components/finance/challan-print"
import { getInstitute } from "@/lib/tenant-server"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { challanCandidates, listChallans } from "@/server/modules/fees/challans"

export const metadata: Metadata = { title: "Challans" }

async function Challans({ bank }: { bank?: BankDetails }) {
  const ctx = await getContext()
  const [rows, candidates, canEdit] = await Promise.all([
    listChallans(ctx),
    challanCandidates(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <ChallansTable
      rows={rows}
      candidates={candidates}
      bank={bank}
      today={campusToday()}
      canEdit={canEdit}
    />
  )
}

export default async function ChallansPage() {
  // The one institute; read without the URL so the shell renders at once.
  const { settings } = await getInstitute()
  return (
    <>
      <PageHeader
        title="Challans"
        description="Bank fee vouchers. Parents pay at the bank; mark them paid here or reconcile the bank file."
      />
      {!settings.bank && (
        <Alert className="mb-4">
          <Landmark />
          <AlertTitle>Bank details missing</AlertTitle>
          <AlertDescription>
            Add your account title, bank and IBAN in{" "}
            <Link href="/admin/settings" className="underline">
              Settings → Institute
            </Link>{" "}
            to print challans.
          </AlertDescription>
        </Alert>
      )}
      <Suspense fallback={<DetailSkeleton />}>
        <Challans bank={settings.bank} />
      </Suspense>
    </>
  )
}
