import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { BackButton } from "@/components/shared/profile-header"
import { TranscriptView } from "@/components/exams/documents"
import { PrintButton } from "@/components/shared/print-button"
import { studentById, students } from "@/lib/mock/people"

export function generateStaticParams() {
  return students.map((s) => ({ id: s.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/exams/transcripts/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: `Transcript · ${studentById(id)?.name ?? id}` }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const s = studentById(id)
  if (!s) notFound()
  return (
    <>
      <div className="mb-4">
        <BackButton href="/admin/exams/transcripts" label="Transcripts" />
      </div>
      <Tabs defaultValue="transcript">
        <TabsList className="mb-4">
          <TabsTrigger value="transcript">Transcript</TabsTrigger>
          <TabsTrigger value="card">Result card</TabsTrigger>
        </TabsList>
        <TabsContent value="transcript" className="grid gap-4">
          <div className="flex justify-end">
            <PrintButton targetId="doc-transcript" label="Print transcript" />
          </div>
          <div id="doc-transcript">
            <TranscriptView student={s} kind="transcript" />
          </div>
        </TabsContent>
        <TabsContent value="card" className="grid gap-4">
          <div className="flex justify-end">
            <PrintButton targetId="doc-card" label="Print result card" />
          </div>
          <div id="doc-card">
            <TranscriptView student={s} kind="result-card" />
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function TranscriptPage({
  params,
}: PageProps<"/[tenant]/admin/exams/transcripts/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
