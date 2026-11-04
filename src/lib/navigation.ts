import {
  Award,
  Activity,
  Blocks,
  Building2,
  Receipt,
  Sparkles,
  Tags,
  UsersRound,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileQuestion,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  NotebookPen,
  PartyPopper,
  Presentation,
  Settings,
  Sun,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

export type Portal = "admin" | "trainer" | "student" | "platform"

export type NavLink = { title: string; href: string }

export type NavItem = NavLink & {
  icon: LucideIcon
  /** Child links shown in a collapsible sub-menu. */
  items?: NavLink[]
}

export type NavGroup = { label: string; items: NavItem[] }

export const portalMeta: Record<
  Portal,
  {
    label: string
    home: string
    user: { name: string; role: string; email: string }
  }
> = {
  admin: {
    label: "Admin",
    home: "/admin",
    user: {
      name: "Ayesha Khan",
      role: "Super Admin",
      email: "admin@studyblueocean.com",
    },
  },
  trainer: {
    label: "Trainer",
    home: "/trainer",
    user: {
      name: "Usman Tariq",
      role: "Trainer · Computing",
      email: "usman@studyblueocean.com",
    },
  },
  student: {
    label: "Student",
    home: "/student",
    user: {
      name: "Hamza Ali",
      role: "HND Business · BO-2410",
      email: "hamza.ali@student.bo",
    },
  },
  platform: {
    label: "Platform",
    home: "/platform",
    user: {
      name: "Sohaib Akram",
      role: "Platform Owner",
      email: "owner@campus.studyblueocean.com",
    },
  },
}

const adminNav: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
      {
        title: "Calendar",
        href: "/admin/calendar",
        icon: CalendarDays,
        items: [
          { title: "Calendar", href: "/admin/calendar" },
          { title: "Events", href: "/admin/events" },
          { title: "Holidays", href: "/admin/holidays" },
        ],
      },
    ],
  },
  {
    label: "People & academics",
    items: [
      {
        title: "People",
        href: "/admin/students",
        icon: Users,
        items: [
          { title: "Students", href: "/admin/students" },
          { title: "Trainers", href: "/admin/trainers" },
          { title: "Staff", href: "/admin/staff" },
          { title: "Parents", href: "/admin/parents" },
          { title: "Roles & permissions", href: "/admin/roles" },
          { title: "User access", href: "/admin/roles/users" },
        ],
      },
      {
        title: "Academics",
        href: "/admin/courses",
        icon: BookOpen,
        items: [
          { title: "Programmes & courses", href: "/admin/courses" },
          { title: "Intakes & batches", href: "/admin/batches" },
          { title: "Enrolments", href: "/admin/enrolments" },
          { title: "Timetable", href: "/admin/timetable" },
          { title: "Rooms", href: "/admin/rooms" },
        ],
      },
    ],
  },
  {
    label: "Learning",
    items: [
      {
        title: "Teaching",
        href: "/admin/classes",
        icon: Presentation,
        items: [
          { title: "Classes", href: "/admin/classes" },
          { title: "Attendance", href: "/admin/attendance" },
          { title: "Lessons", href: "/admin/lessons" },
          { title: "Assignments", href: "/admin/assignments" },
          { title: "Quizzes & question bank", href: "/admin/quizzes" },
        ],
      },
      {
        title: "Exams",
        href: "/admin/exams",
        icon: ClipboardCheck,
        items: [
          { title: "Exam schedule", href: "/admin/exams" },
          { title: "Marks entry", href: "/admin/exams/marks" },
          { title: "Results", href: "/admin/exams/results" },
          { title: "Transcripts", href: "/admin/exams/transcripts" },
          { title: "External exams", href: "/admin/exams/external" },
          { title: "Grade rules", href: "/admin/exams/grade-rules" },
        ],
      },
      {
        title: "Certificates",
        href: "/admin/certificates",
        icon: Award,
        items: [
          { title: "Templates", href: "/admin/certificates/templates" },
          { title: "Issue", href: "/admin/certificates/issue" },
          { title: "Register", href: "/admin/certificates" },
        ],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        title: "Communication",
        href: "/admin/announcements",
        icon: Megaphone,
        items: [
          { title: "Announcements", href: "/admin/announcements" },
          { title: "Notifications", href: "/admin/notifications" },
          { title: "Messages", href: "/admin/messages" },
          { title: "Support tickets", href: "/admin/tickets" },
        ],
      },
      {
        title: "Finance",
        href: "/admin/finance",
        icon: Wallet,
        items: [
          { title: "Fee plans", href: "/admin/finance/fee-plans" },
          { title: "Invoices", href: "/admin/finance/invoices" },
          { title: "Payments", href: "/admin/finance/payments" },
          { title: "Dues", href: "/admin/finance/dues" },
          { title: "Discounts", href: "/admin/finance/discounts" },
          { title: "Refunds", href: "/admin/finance/refunds" },
          { title: "Expenses", href: "/admin/finance/expenses" },
          { title: "Payroll", href: "/admin/finance/payroll" },
        ],
      },
      {
        title: "HR",
        href: "/admin/hr",
        icon: Briefcase,
        items: [
          { title: "Staff attendance", href: "/admin/hr/attendance" },
          { title: "Leave requests", href: "/admin/hr/leave" },
          { title: "Contracts", href: "/admin/hr/contracts" },
        ],
      },
    ],
  },
  {
    label: "Insights & system",
    items: [
      {
        title: "Reports",
        href: "/admin/reports",
        icon: BarChart3,
        items: [
          { title: "Academic", href: "/admin/reports/academic" },
          { title: "Attendance", href: "/admin/reports/attendance" },
          { title: "Finance", href: "/admin/reports/finance" },
          { title: "Trainer", href: "/admin/reports/trainer" },
          { title: "Custom export", href: "/admin/reports/export" },
        ],
      },
      {
        title: "Settings",
        href: "/admin/settings",
        icon: Settings,
        items: [
          { title: "Institute", href: "/admin/settings" },
          { title: "Branding", href: "/admin/settings/branding" },
          { title: "Language & region", href: "/admin/settings/language" },
          { title: "Terminology", href: "/admin/settings/terminology" },
          { title: "Academic structure", href: "/admin/settings/structure" },
          { title: "Academic year", href: "/admin/settings/academic-year" },
          { title: "Custom fields", href: "/admin/settings/custom-fields" },
          { title: "ID formats", href: "/admin/settings/id-formats" },
          { title: "Currencies & tax", href: "/admin/settings/currencies" },
          { title: "Grading", href: "/admin/settings/grading" },
          { title: "Templates", href: "/admin/settings/templates" },
          { title: "Integrations", href: "/admin/settings/integrations" },
          {
            title: "Subscription & usage",
            href: "/admin/settings/subscription",
          },
          { title: "Audit log & logins", href: "/admin/settings/audit-log" },
          { title: "Backups", href: "/admin/settings/backups" },
        ],
      },
    ],
  },
]

const trainerNav: NavGroup[] = [
  {
    label: "Teaching",
    items: [
      { title: "Today", href: "/trainer", icon: Sun },
      { title: "My timetable", href: "/trainer/timetable", icon: CalendarDays },
      { title: "My batches", href: "/trainer/batches", icon: Users },
      { title: "Lessons", href: "/trainer/lessons", icon: BookOpen },
      { title: "Assignments", href: "/trainer/assignments", icon: NotebookPen },
      { title: "Quizzes", href: "/trainer/quizzes", icon: FileQuestion },
      { title: "Marks", href: "/trainer/marks", icon: ClipboardList },
    ],
  },
  {
    label: "Me",
    items: [
      {
        title: "Announcements",
        href: "/trainer/announcements",
        icon: Megaphone,
      },
      { title: "Leave & pay", href: "/trainer/leave-pay", icon: Wallet },
      { title: "My profile", href: "/trainer/profile", icon: UserRound },
    ],
  },
]

const studentNav: NavGroup[] = [
  {
    label: "Learning",
    items: [
      { title: "Dashboard", href: "/student", icon: LayoutDashboard },
      { title: "Timetable", href: "/student/timetable", icon: CalendarDays },
      { title: "Courses", href: "/student/courses", icon: GraduationCap },
      { title: "Assignments", href: "/student/assignments", icon: NotebookPen },
      { title: "Quizzes", href: "/student/quizzes", icon: FileQuestion },
      { title: "Results", href: "/student/results", icon: FileText },
      { title: "Attendance", href: "/student/attendance", icon: CalendarCheck },
    ],
  },
  {
    label: "Campus",
    items: [
      { title: "Events", href: "/student/events", icon: PartyPopper },
      { title: "Fees", href: "/student/fees", icon: CreditCard },
      { title: "Certificates", href: "/student/certificates", icon: Award },
      { title: "Help", href: "/student/help", icon: LifeBuoy },
    ],
  },
]

// The product owner's console (not part of any institute).
const platformNav: NavGroup[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", href: "/platform", icon: LayoutDashboard }],
  },
  {
    label: "Customers",
    items: [
      {
        title: "Institutes",
        href: "/platform/institutes",
        icon: Building2,
        items: [
          { title: "All institutes", href: "/platform/institutes" },
          { title: "New institute", href: "/platform/institutes/new" },
        ],
      },
      { title: "Support", href: "/platform/support", icon: LifeBuoy },
      {
        title: "Announcements",
        href: "/platform/announcements",
        icon: Megaphone,
      },
    ],
  },
  {
    label: "Business",
    items: [
      { title: "Plans & pricing", href: "/platform/plans", icon: Tags },
      { title: "Billing", href: "/platform/billing", icon: Receipt },
      { title: "Modules", href: "/platform/modules", icon: Blocks },
      { title: "AI usage", href: "/platform/ai", icon: Sparkles },
    ],
  },
  {
    label: "System",
    items: [
      { title: "Team", href: "/platform/team", icon: UsersRound },
      { title: "System", href: "/platform/system", icon: Activity },
    ],
  },
]

export const navigation: Record<Portal, NavGroup[]> = {
  admin: adminNav,
  trainer: trainerNav,
  student: studentNav,
  platform: platformNav,
}

/** Every href in a portal, so the longest prefix of the URL marks the active link. */
function allLinks(portal: Portal): NavLink[] {
  return navigation[portal].flatMap((g) =>
    g.items.flatMap((item) => [item, ...(item.items ?? [])]),
  )
}

export function findActiveHref(
  portal: Portal,
  pathname: string,
): string | undefined {
  return allLinks(portal)
    .map((l) => l.href)
    .filter((href) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0]
}

/** Breadcrumb trail for a URL: parent menu (if any) then the page itself. */
export function findNavTrail(portal: Portal, pathname: string): NavLink[] {
  const active = findActiveHref(portal, pathname)
  if (!active) return []
  for (const group of navigation[portal]) {
    for (const item of group.items) {
      const child = item.items?.find((c) => c.href === active)
      if (child) {
        return child.title === item.title
          ? [child]
          : [{ title: item.title, href: item.href }, child]
      }
      if (item.href === active && !item.items) return [item]
    }
  }
  return []
}

/** `[...slug]` params for every menu link below the portal home (used to prerender placeholders). */
export function portalSlugs(portal: Portal): { slug: string[] }[] {
  const home = portalMeta[portal].home
  const hrefs = new Set(allLinks(portal).map((l) => l.href))
  return [...hrefs]
    .filter((href) => href !== home)
    .map((href) => ({ slug: href.slice(home.length + 1).split("/") }))
}
