import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { BackButton } from "@/components/shared/profile-header"
import { TranscriptView } from "@/components/exams/documents"
import { PrintButton } from "@/components/shared/print-button"
import { getContext } from "@/server/context/context"
import { transcript } from "@/server/modules/exams/transcripts"

export const metadata: Metadata = { title: "Transcript" }

type Props = PageProps<"/[tenant]/admin/exams/transcripts/[id]">

async function Content({ params, searchParams }: Props) {
  const { id } = await params
  const { course } = await searchParams
  const t = await transcript(
    await getContext(),
    id,
    typeof course === "string" ? course : undefined,
  )
  if (!t) notFound()
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <BackButton href="/admin/exams/transcripts" label="Transcripts" />
        {t.courses.length > 1 &&
          t.courses.map((c) => (
            <Button
              key={c.id}
              size="sm"
              variant={c.id === t.courseId ? "default" : "outline"}
              nativeButton={false}
              render={
                <Link href={`/admin/exams/transcripts/${id}?course=${c.id}`} />
              }
            >
              {c.name}
            </Button>
          ))}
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
            <TranscriptView transcript={t} kind="transcript" />
          </div>
        </TabsContent>
        <TabsContent value="card" className="grid gap-4">
          <div className="flex justify-end">
            <PrintButton targetId="doc-card" label="Print result card" />
          </div>
          <div id="doc-card">
            <TranscriptView transcript={t} kind="result-card" />
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function TranscriptPage(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content {...props} />
    </Suspense>
  )
}
