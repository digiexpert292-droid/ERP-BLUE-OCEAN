"use server"

import { buildIndex } from "@/lib/search"
import {
  MIN_QUERY,
  searchIndex,
  type SearchKind,
  type SearchItem,
} from "@/lib/search-rules"
import { getInstitute } from "@/lib/tenant-server"
import { getContext } from "@/server/context/context"

// Global search for the topbar palette. The institute and the person come from
// the session, so results only ever include what that plan and role may see.

export type SearchGroup = { kind: SearchKind; items: SearchItem[] }

const MAX_QUERY = 80

export async function searchApp(query: string): Promise<SearchGroup[]> {
  const q = query.slice(0, MAX_QUERY)
  if (q.trim().length < MIN_QUERY) return []
  const [ctx, tenant] = await Promise.all([getContext(), getInstitute()])
  if (!ctx.viewer) return []
  const index = await buildIndex(ctx, q, tenant.type)
  return searchIndex(index, q, new Set(ctx.modules))
}
