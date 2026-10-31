import { moduleForPath, type ModuleId } from "@/lib/modules"
import type { NavGroup, NavItem } from "@/lib/navigation"

// Menus show only what the institute bought. Data-free: used by the sidebar.

const allowed = (href: string, enabled: Set<ModuleId>) => {
  const id = moduleForPath(href)
  return id === null || enabled.has(id)
}

function filterItem(item: NavItem, enabled: Set<ModuleId>): NavItem | null {
  if (!item.items) return allowed(item.href, enabled) ? item : null
  const children = item.items.filter((c) => allowed(c.href, enabled))
  if (!children.length) return null
  return children.length === item.items.length
    ? item
    : { ...item, items: children }
}

export function filterNav(
  groups: NavGroup[],
  enabled: Set<ModuleId>,
): NavGroup[] {
  return groups
    .map((g) => ({
      ...g,
      items: g.items
        .map((i) => filterItem(i, enabled))
        .filter((i): i is NavItem => i !== null),
    }))
    .filter((g) => g.items.length > 0)
}
