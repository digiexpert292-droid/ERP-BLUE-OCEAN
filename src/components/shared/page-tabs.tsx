import { Suspense, type ReactNode } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { UrlTabs } from "@/components/shared/url-tabs"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

// Tabs for a page that joins a few related screens. `?tab=<value>` opens a
// tab directly, so old links and dashboard shortcuts land on the right one.

export type PageTab = { value: string; label: string; content: ReactNode }

export function PageTabs({ tabs }: { tabs: PageTab[] }) {
  return (
    <UrlTabs values={tabs.map((t) => t.value)}>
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
    </UrlTabs>
  )
}
