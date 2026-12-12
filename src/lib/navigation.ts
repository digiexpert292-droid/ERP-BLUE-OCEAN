import {
  Award,
  Blocks,
  Building2,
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
  Landmark,
  type LucideIcon,
  MessageSquare,
  Sheet,
  ListChecks,
  MessagesSquare,
  Route,
  Trophy,
  Video,
} from "lucide-react"
import type { InstituteType } from "@/lib/tenancy"

export type Portal = "admin" | "trainer" | "student" | "parent" | "platform"

export type NavLink = {
  title: string
  href: string
  /** Only shown to these kinds of institute (e.g. school-only screens). */
  types?: InstituteType[]
}

export type NavItem = NavLink & {
  icon: LucideIcon
  /** Only shown to these kinds of institute (e.g. school-only screens). */
  types?: InstituteType[]
  /** Child links shown in a collapsible sub-menu. */
  items?: NavLink[]
}

export type NavGroup = { label: string; items: NavItem[] }

export const portalMeta: Record<
  Portal,
  {
    label: string
    home: string
  }
> = {
  admin: {
    label: "Admin",
    home: "/admin",
  },
  trainer: {
    label: "Trainer",
    home: "/trainer",
  },
  student: {
    label: "Student",
    home: "/student",
  },
  parent: {
    label: "Parent",
    home: "/parent",
  },
  platform: {
    label: "Platform",
    home: "/platform",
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
          { title: "Gradebook", href: "/admin/gradebook" },
        ],
      },
      {
        title: "Engagement",
        href: "/admin/discussions",
        icon: MessagesSquare,
        items: [
          { title: "Discussions", href: "/admin/discussions" },
          { title: "Learning paths", href: "/admin/learning-paths" },
          { title: "Live classes", href: "/admin/live-classes" },
          { title: "Media library", href: "/admin/library" },
          { title: "Syllabus coverage", href: "/admin/syllabus" },
          { title: "Surveys", href: "/admin/surveys" },
          { title: "Gamification", href: "/admin/gamification" },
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
          { title: "Challans", href: "/admin/finance/challans" },
          { title: "Invoices", href: "/admin/finance/invoices" },
          { title: "Payments", href: "/admin/finance/payments" },
          { title: "Dues", href: "/admin/finance/dues" },
          { title: "Discounts", href: "/admin/finance/discounts" },
          { title: "Refunds", href: "/admin/finance/refunds" },
          {
            title: "Scholarships",
            href: "/admin/finance/scholarships",
          },
          { title: "Waivers", href: "/admin/finance/waivers" },
          { title: "Payment links", href: "/admin/finance/payment-links" },
          {
            title: "Bank reconciliation",
            href: "/admin/finance/reconciliation",
          },
          { title: "Defaulters", href: "/admin/finance/defaulters" },
          { title: "Day close", href: "/admin/finance/day-close" },
          { title: "Expenses", href: "/admin/finance/expenses" },
          { title: "Payroll", href: "/admin/finance/payroll" },
        ],
      },
      {
        title: "Accounting",
        href: "/admin/accounting",
        icon: Landmark,
        items: [
          { title: "Chart of accounts", href: "/admin/accounting" },
          { title: "Vouchers", href: "/admin/accounting/vouchers" },
          { title: "Cash & bank books", href: "/admin/accounting/books" },
          { title: "General ledger", href: "/admin/accounting/ledger" },
          {
            title: "Bank book reconciliation",
            href: "/admin/accounting/bank-reconciliation",
          },
          { title: "Statements", href: "/admin/accounting/statements" },
          { title: "Budgets", href: "/admin/accounting/budgets" },
          { title: "Payables", href: "/admin/accounting/payables" },
          { title: "Fixed assets", href: "/admin/accounting/assets" },
          { title: "Year close", href: "/admin/accounting/year-close" },
        ],
      },
      {
        title: "HR",
        href: "/admin/hr",
        icon: Briefcase,
        items: [
          { title: "Overview", href: "/admin/hr" },
          { title: "Recruitment", href: "/admin/hr/recruitment" },
          { title: "Onboarding", href: "/admin/hr/onboarding" },
          { title: "Appraisals", href: "/admin/hr/appraisals" },
          { title: "Documents", href: "/admin/hr/documents" },
          { title: "Org chart", href: "/admin/hr/org-chart" },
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
          { title: "At-risk students", href: "/admin/at-risk" },
        ],
      },
      {
        title: "Settings",
        href: "/admin/settings",
        icon: Settings,
        items: [
          { title: "Institute", href: "/admin/settings" },
          { title: "Branding", href: "/admin/settings/branding" },
          { title: "Campuses", href: "/admin/settings/campuses" },
          { title: "Payroll tax", href: "/admin/settings/currencies" },
          { title: "Grading", href: "/admin/settings/grading" },
          { title: "Templates", href: "/admin/settings/templates" },
          { title: "AI", href: "/admin/settings/ai" },
          { title: "Audit log & logins", href: "/admin/settings/audit-log" },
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
      { title: "Gradebook", href: "/trainer/gradebook", icon: Sheet },
      {
        title: "Lesson plans",
        href: "/trainer/lesson-plans",
        icon: ListChecks,
      },
      { title: "Live classes", href: "/trainer/live-classes", icon: Video },
      {
        title: "Discussions",
        href: "/trainer/discussions",
        icon: MessagesSquare,
      },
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
      { title: "Recordings", href: "/student/recordings", icon: Video },
      {
        title: "Discussions",
        href: "/student/discussions",
        icon: MessagesSquare,
      },
      { title: "Learning paths", href: "/student/paths", icon: Route },
      { title: "Achievements", href: "/student/achievements", icon: Trophy },
      { title: "Surveys", href: "/student/surveys", icon: ClipboardList },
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

const parentNav: NavGroup[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", href: "/parent", icon: LayoutDashboard }],
  },
  {
    label: "My children",
    items: [
      { title: "Attendance", href: "/parent/attendance", icon: CalendarCheck },
      { title: "Classes", href: "/parent/timetable", icon: CalendarDays },
      { title: "Results", href: "/parent/results", icon: FileText },
      { title: "Fees", href: "/parent/fees", icon: CreditCard },
    ],
  },
  {
    label: "Institute",
    items: [
      { title: "Announcements", href: "/parent/circulars", icon: Megaphone },
      { title: "Messages", href: "/parent/messages", icon: MessageSquare },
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
      { title: "Institutes", href: "/platform/institutes", icon: Building2 },
    ],
  },
  {
    label: "Product",
    items: [
      { title: "Plans & pricing", href: "/platform/plans", icon: Tags },
      { title: "Modules", href: "/platform/modules", icon: Blocks },
      { title: "AI usage", href: "/platform/ai", icon: Sparkles },
    ],
  },
  {
    label: "System",
    items: [{ title: "Team", href: "/platform/team", icon: UsersRound }],
  },
]

export const navigation: Record<Portal, NavGroup[]> = {
  admin: adminNav,
  trainer: trainerNav,
  student: studentNav,
  parent: parentNav,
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
