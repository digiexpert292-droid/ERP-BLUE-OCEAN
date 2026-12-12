import { moduleForPath, type ModuleId } from "@/lib/modules"
import type { NavGroup, NavItem } from "@/lib/navigation"
import type { InstituteType } from "@/lib/tenancy"

// Menus show only what the institute bought and what fits its kind (school-only
// screens). Data-free: used by the sidebar.

const allowed = (href: string, enabled: Set<ModuleId>) => {
  const id = moduleForPath(href)
  return id === null || enabled.has(id)
}

const fitsType = (types: InstituteType[] | undefined, type?: InstituteType) =>
  !types || (!!type && types.includes(type))

function filterItem(
  item: NavItem,
  enabled: Set<ModuleId>,
  type?: InstituteType,
): NavItem | null {
  if (!fitsType(item.types, type)) return null
  if (!item.items) return allowed(item.href, enabled) ? item : null
  const children = item.items.filter(
    (c) => allowed(c.href, enabled) && fitsType(c.types, type),
  )
  if (!children.length) return null
  return children.length === item.items.length
    ? item
    : { ...item, items: children }
}

export function filterNav(
  groups: NavGroup[],
  enabled: Set<ModuleId>,
  type?: InstituteType,
): NavGroup[] {
  return groups
    .map((g) => ({
      ...g,
      items: g.items
        .map((i) => filterItem(i, enabled, type))
        .filter((i): i is NavItem => i !== null),
    }))
    .filter((g) => g.items.length > 0)
}
