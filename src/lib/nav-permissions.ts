import type { ModuleKey } from "@/lib/rbac"

// Which permission row (Roles & permissions) an admin-portal screen belongs
// to. The menu hides screens a person has no access to at all, and the staff
// portal shell refuses them when the URL is typed. Data-free.

/** Longest prefix wins; screens not listed (Dashboard, My leave & pay, Notifications, Messages, Tickets) are for everyone. */
const byPrefix: [string, ModuleKey][] = [
  ["/admin/calendar", "events"],
  ["/admin/events", "events"],
  ["/admin/holidays", "timetable"],
  ["/admin/students", "students"],
  ["/admin/parents", "students"],
  ["/admin/enrolments", "students"],
  ["/admin/at-risk", "students"],
  ["/admin/trainers", "staff"],
  ["/admin/staff", "staff"],
  ["/admin/hr", "staff"],
  ["/admin/roles", "users"],
  ["/admin/courses", "courses"],
  ["/admin/batches", "courses"],
  ["/admin/rooms", "courses"],
  ["/admin/timetable", "timetable"],
  ["/admin/classes", "timetable"],
  ["/admin/attendance", "attendance"],
  ["/admin/lessons", "lessons"],
  ["/admin/discussions", "lessons"],
  ["/admin/live-classes", "lessons"],
  ["/admin/library", "lessons"],
  ["/admin/syllabus", "lessons"],
  ["/admin/surveys", "lessons"],
  ["/admin/assignments", "assessments"],
  ["/admin/quizzes", "assessments"],
  ["/admin/gradebook", "assessments"],
  ["/admin/exams", "exams"],
  ["/admin/certificates", "certificates"],
  ["/admin/announcements", "announcements"],
  ["/admin/finance", "fees"],
  ["/admin/finance/expenses", "expenses"],
  ["/admin/finance/payroll", "expenses"],
  ["/admin/accounting", "expenses"],
  ["/admin/reports", "reports"],
  ["/admin/reports/attendance", "attendance"],
  ["/admin/reports/finance", "expenses"],
  ["/admin/settings", "settings"],
  ["/admin/settings/grading", "exams"],
]

/** Request header the proxy fills with the visible path, e.g. "/admin/settings". */
export const VISIBLE_PATH_HEADER = "x-bo-path"

const matches = (href: string, prefix: string) =>
  href === prefix || href.startsWith(`${prefix}/`)

/** The permission row a screen needs, or null when everyone may open it. */
export function permissionForPath(href: string): ModuleKey | null {
  let best: [string, ModuleKey] | null = null
  for (const entry of byPrefix)
    if (matches(href, entry[0]) && (!best || entry[0].length > best[0].length))
      best = entry
  return best?.[1] ?? null
}
