import { Suspense, type ReactNode } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

// Tabs for a page that joins a few related screens. `?tab=<value>` opens a
// tab directly, so old links and dashboard shortcuts land on the right one.

export type PageTab = { value: string; label: string; content: ReactNode }

export async function PageTabs({
  searchParams,
  tabs,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
  tabs: PageTab[]
}) {
  const { tab } = await searchParams
  const asked = Array.isArray(tab) ? tab[0] : tab
  const open = tabs.find((t) => t.value === asked)?.value ?? tabs[0]!.value
  return (
    <Tabs defaultValue={open}>
      <TabsList className="mb-4">
        {tabs.map((t) => (
          <TabsTrigger key={t.value} value={t.value} className="px-3">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((t) => (
        <TabsContent key={t.value} value={t.value}>
          <Suspense fallback={<DetailSkeleton />}>{t.content}</Suspense>
        </TabsContent>
      ))}
    </Tabs>
  )
}
