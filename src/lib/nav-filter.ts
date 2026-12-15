import { moduleForPath, type ModuleId } from "@/lib/modules"
import type { NavGroup, NavItem } from "@/lib/navigation"
import { permissionForPath } from "@/lib/nav-permissions"
import type { ModuleKey } from "@/lib/rbac"
import type { InstituteType } from "@/lib/tenancy"

// Menus show only what the institute bought, what fits its kind (school-only
// screens) and what the person may open at all (their role and overrides).
// Data-free: used by the sidebar.

type Filter = { enabled: Set<ModuleId>; blocked: ReadonlySet<ModuleKey> }

const allowed = (href: string, { enabled, blocked }: Filter) => {
  const id = moduleForPath(href)
  const permission = permissionForPath(href)
  return (
    (id === null || enabled.has(id)) &&
    (permission === null || !blocked.has(permission))
  )
}

const fitsType = (types: InstituteType[] | undefined, type?: InstituteType) =>
  !types || (!!type && types.includes(type))

function filterItem(
  item: NavItem,
  filter: Filter,
  type?: InstituteType,
): NavItem | null {
  if (!fitsType(item.types, type)) return null
  if (!item.items) return allowed(item.href, filter) ? item : null
  const children = item.items.filter(
    (c) => allowed(c.href, filter) && fitsType(c.types, type),
  )
  if (!children.length) return null
  return children.length === item.items.length
    ? item
    : { ...item, items: children }
}

/** `blocked`: permission rows the person has no access to ("No access"). */
export function filterNav(
  groups: NavGroup[],
  enabled: Set<ModuleId>,
  type?: InstituteType,
  blocked: ReadonlySet<ModuleKey> = new Set(),
): NavGroup[] {
  const filter = { enabled, blocked }
  return groups
    .map((g) => ({
      ...g,
      items: g.items
        .map((i) => filterItem(i, filter, type))
        .filter((i): i is NavItem => i !== null),
    }))
    .filter((g) => g.items.length > 0)
}
