import "server-only"
import type { ModuleId } from "@/lib/modules"
import { prisma } from "@/server/db/prisma"

// Switched-on modules per institute for the proxy, which runs on every
// request. Kept in memory for a minute so pages don't wait on the database;
// a module switched off takes effect within that minute.

const TTL_MS = 60_000
const cache = new Map<string, { at: number; modules: ReadonlySet<ModuleId> }>()

export async function enabledModulesFor(
  slug: string,
): Promise<ReadonlySet<ModuleId> | null> {
  const hit = cache.get(slug)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.modules

  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: {
      modules: { where: { enabled: true }, select: { moduleId: true } },
    },
  })
  // Unknown institute: nothing to lock here; its layout answers 404.
  if (!tenant) return null

  const modules = new Set(tenant.modules.map((m) => m.moduleId as ModuleId))
  cache.set(slug, { at: Date.now(), modules })
  return modules
}

/** Drops the cached modules so the next request reads them again. */
export function forgetModules(slug: string) {
  cache.delete(slug)
}
