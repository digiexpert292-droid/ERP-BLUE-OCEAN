import type { PlatformRole, RoleKey } from "@/lib/rbac"
import type { Campus } from "@/lib/tenancy"

// Campus (branch) rules. Data-free: used by the topbar switcher.

export type CampusChoice = string | "all"

export const CAMPUS_COOKIE = "bo_campus"

/** Institute-wide roles see every campus; others work in their own campus. */
export const seesAllCampuses = (role: RoleKey | PlatformRole) =>
  role === "super_admin" || role === "admin" || role === "accounts"

/** Only shown when there is more than one campus to choose between. */
export function showCampusSwitcher(campuses: Campus[], canSeeAll: boolean) {
  return campuses.length > 1 && canSeeAll
}

export function campusLabel(campuses: Campus[], choice: CampusChoice) {
  return choice === "all"
    ? "All campuses"
    : (campuses.find((c) => c.id === choice)?.name ?? "All campuses")
}
