import type { Metadata } from "next"
import { Suspense } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { LedgerView } from "@/components/accounting/ledger-view"
import { NoChart } from "@/components/accounting/no-chart"
import { getContext } from "@/server/context/context"
import { ledgerScreenData } from "@/server/modules/accounting/ledger-data"

export const metadata: Metadata = { title: "Cash & bank books" }

async function Books() {
  const d = await ledgerScreenData(await getContext())
  const books = [
    {
      id: "cash",
      title: "Cash book",
      accounts: d.accounts.filter((a) => a.isCash),
    },
    {
      id: "bank",
      title: "Bank book",
      accounts: d.accounts.filter((a) => a.isBank),
    },
  ].filter((b) => b.accounts.length)
  if (!books.length) return <NoChart />
  return (
    <Tabs defaultValue={books[0]!.id}>
      <TabsList className="mb-4">
        {books.map((b) => (
          <TabsTrigger key={b.id} value={b.id} className="px-3">
            {b.title}
          </TabsTrigger>
        ))}
      </TabsList>
      {books.map((b) => (
        <TabsContent key={b.id} value={b.id}>
          <LedgerView
            id={`${b.id}-book`}
            accounts={b.accounts}
            entries={d.entries.filter((e) =>
              e.lines.some((l) => b.accounts.some((a) => a.code === l.account)),
            )}
            costCentres={d.costCentres}
            defaultAccount={b.accounts[0]!.code}
            defaultFrom={d.yearStart}
            today={d.today}
          />
        </TabsContent>
      ))}
    </Tabs>
  )
}

export default function BooksPage() {
  return (
    <>
      <PageHeader
        title="Cash & bank books"
        description="Every receipt and payment through cash in hand and the bank, with a running balance."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Books />
      </Suspense>
    </>
  )
}
