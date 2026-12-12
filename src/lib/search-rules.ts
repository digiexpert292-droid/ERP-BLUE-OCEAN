import type { ModuleId } from "@/lib/modules"

// Pure rules for global search and the approvals inbox. Data-free.

export type SearchKind = "Pages" | "Students" | "Staff" | "Batches" | "Invoices"

export const searchKinds: SearchKind[] = [
  "Pages",
  "Students",
  "Staff",
  "Batches",
  "Invoices",
]

export type SearchItem = {
  kind: SearchKind
  id: string
  title: string
  detail: string
  href: string
  /** Owning module; items whose module is off are never returned. */
  module?: ModuleId
}

export const MIN_QUERY = 2
export const PER_GROUP = 5

/** Lower case with accents removed ("Café" → "cafe"). */
export const normalise = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

export function scoreMatch(query: string, item: SearchItem): number {
  const q = normalise(query.trim())
  if (!q) return 0
  const title = normalise(item.title)
  if (normalise(item.id) === q) return 100
  if (title.startsWith(q)) return 50
  if (title.split(/[\s\-·]+/).some((w) => w.startsWith(q))) return 30
  if (title.includes(q) || normalise(item.detail).includes(q)) return 10
  return 0
}

export function searchIndex(
  items: SearchItem[],
  query: string,
  allowed: Set<ModuleId>,
): { kind: SearchKind; items: SearchItem[] }[] {
  if (query.trim().length < MIN_QUERY) return []
  const hits = items
    .filter((i) => !i.module || allowed.has(i.module))
    .map((i) => ({ i, score: scoreMatch(query, i) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || a.i.title.localeCompare(b.i.title))
  return searchKinds
    .map((kind) => ({
      kind,
      items: hits
        .filter((h) => h.i.kind === kind)
        .slice(0, PER_GROUP)
        .map((h) => h.i),
    }))
    .filter((g) => g.items.length > 0)
}

// ------------------------------------------------------------- Approvals

export type InboxGroup = {
  area: string
  module: ModuleId
  /** An item may belong to its own module (e.g. payroll under Finance). */
  items: { label: string; count: number; href: string; module?: ModuleId }[]
}

export function inboxTotals(
  groups: InboxGroup[],
  allowed: Set<ModuleId>,
): { groups: InboxGroup[]; total: number } {
  const shown = groups
    .filter((g) => allowed.has(g.module))
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => i.count > 0 && (!i.module || allowed.has(i.module)),
      ),
    }))
    .filter((g) => g.items.length > 0)
  return {
    groups: shown,
    total: shown.reduce(
      (n, g) => n + g.items.reduce((m, i) => m + i.count, 0),
      0,
    ),
  }
}
