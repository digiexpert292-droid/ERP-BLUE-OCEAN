import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ResultSheetView } from "@/components/exams/result-sheet-view"
import { getContext } from "@/server/context/context"
import { resultSheet } from "@/server/modules/exams/results"

export const metadata: Metadata = { title: "Result sheet" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const sheet = await resultSheet(await getContext(), id)
  if (!sheet) notFound()
  return <ResultSheetView sheet={sheet} base="/trainer/exams" />
}

export default function TrainerResultSheetPage({
  params,
}: PageProps<"/[tenant]/trainer/exams/results/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
