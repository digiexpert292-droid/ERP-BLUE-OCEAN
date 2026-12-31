import {
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
} from "@/components/ui/select"
import type { RoleCard } from "@/server/modules/access/roles"

/** Roles that come with a trainer, student or parent record. */
export const recordRoles: readonly string[] = ["trainer", "student", "parent"]

/** Roles any office login may get: built-in and the institute's own. */
export const officeRoles = (roles: RoleCard[]) =>
  roles.filter((r) => r.key !== "super_admin" && !recordRoles.includes(r.key))

const pages: Record<string, string> = {
  trainer: "add from Trainers",
  student: "add from Students",
  parent: "add from Parents",
  super_admin: "can't be given here",
}

/**
 * The role dropdown's list: every role in the institute. Those that can't be
 * given here are shown greyed out with where they come from.
 */
export function RoleOptions({ roles }: { roles: RoleCard[] }) {
  const office = officeRoles(roles)
  const others = roles.filter((r) => !office.includes(r))
  return (
    <SelectContent
      alignItemWithTrigger={false}
      align="end"
      className="w-auto min-w-(--anchor-width)"
    >
      <SelectGroup>
        <SelectLabel>Office roles</SelectLabel>
        {office.map((r) => (
          <SelectItem key={r.key} value={r.key}>
            {r.label}
          </SelectItem>
        ))}
      </SelectGroup>
      <SelectGroup>
        <SelectLabel>Not given from here</SelectLabel>
        {others.map((r) => (
          <SelectItem key={r.key} value={r.key} disabled>
            {r.label} · {pages[r.key]}
          </SelectItem>
        ))}
      </SelectGroup>
    </SelectContent>
  )
}
