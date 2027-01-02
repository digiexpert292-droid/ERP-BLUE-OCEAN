// Communication types and pure rules (announcements, notifications,
// templates, events, messages, tickets). No data lives here.

export type Audience =
  | { kind: "Everyone" }
  | { kind: "Role"; value: "Students" | "Trainers" | "Staff" | "Parents" }
  | { kind: "Course"; value: string }
  | { kind: "Batch"; value: string }

export type Channel = "Portal" | "Email" | "WhatsApp" | "SMS"

export const CHANNELS: Channel[] = ["Portal", "Email", "WhatsApp", "SMS"]

/** SMS and WhatsApp are recorded only until a provider is chosen. */
export const LIVE_CHANNELS: Channel[] = ["Portal", "Email"]

export const AUDIENCE_ROLES = [
  "Students",
  "Trainers",
  "Staff",
  "Parents",
] as const

export type Announcement = {
  id: string
  title: string
  body: string
  author: string
  authorId: string
  /** Course and batch audiences carry the record id as `value`. */
  audience: Audience
  /** What the audience shows as: "Everyone", a role, a course name or batch code. */
  audienceName: string
  channels: Channel[]
  pinned: boolean
  status: "Sent" | "Scheduled" | "Draft"
  sendAt: string
  recipients: number
  reads: number
}

export const audienceLabel = (a: Audience) =>
  a.kind === "Everyone" ? "Everyone" : a.value

/** One person's read receipt for an announcement. */
export type Receipt = {
  id: string
  name: string
  sub: string
  readAt: string | null
}

/** Who an announcement may go to (ids with display names). */
export type AudienceOptions = {
  roles: string[]
  courses: { id: string; name: string }[]
  batches: { id: string; name: string }[]
}

export type NotificationType =
  | "Class"
  | "Assignment"
  | "Quiz"
  | "Marks"
  | "Fees"
  | "Announcement"
  | "Attendance"
  | "Event"
  | "Leave"
  | "Payroll"
  | "Message"
  | "Ticket"

export type AppNotification = {
  id: string
  type: NotificationType
  title: string
  detail: string
  at: string
  unread: boolean
  href?: string
}

/** The viewer's notifications (newest first) and how many are unread. */
export type MyNotifications = { items: AppNotification[]; unread: number }

export type NotificationRule = {
  id: string
  event: string
  when: string
  audience: string
  channels: Channel[]
  enabled: boolean
  templateId?: string | null
}

export type RuleKey =
  | "class-change"
  | "assignment"
  | "assignment-due"
  | "quiz"
  | "work-marked"
  | "question-answered"
  | "survey"
  | "marks"
  | "exam"
  | "certificate"
  | "question-asked"
  | "work-reviewed"
  | "approval-needed"
  | "attendance"
  | "fee-due"
  | "fee-overdue"

export type RuleDefinition = {
  key: RuleKey
  label: string
  timing: string
  audience: string
  type: NotificationType
  channels: Channel[]
  enabled: boolean
  /** Built-in line used when no template is picked. */
  title: string
  detail: string
}

/** The automatic notifications the system knows how to send. */
export const notificationRuleCatalogue: RuleDefinition[] = [
  {
    key: "class-change",
    label: "Class rescheduled, cancelled or restored",
    timing: "Immediately",
    audience: "Batch students and trainers",
    type: "Class",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "{{batch_code}}: class changed",
    detail: "{{change}}",
  },
  {
    key: "assignment",
    label: "New assignment published",
    timing: "Immediately",
    audience: "Batch students",
    type: "Assignment",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "New assignment: {{assignment}}",
    detail: "Due {{due_date}}",
  },
  {
    key: "assignment-due",
    label: "Assignment due tomorrow",
    timing: "Daily, 1 day before",
    audience: "Students who have not submitted",
    type: "Assignment",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "{{assignment}} is due tomorrow",
    detail: "Submit it before {{due_date}}.",
  },
  {
    key: "quiz",
    label: "New quiz published",
    timing: "Immediately",
    audience: "Batch students",
    type: "Quiz",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "New quiz: {{quiz}}",
    detail: "Open from {{opens}} to {{closes}}.",
  },
  {
    key: "work-marked",
    label: "Assignment marked",
    timing: "Immediately",
    audience: "Student",
    type: "Marks",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "{{assignment}} is marked: {{score}}",
    detail: "Open it to read the feedback.",
  },
  {
    key: "question-answered",
    label: "Lesson question answered",
    timing: "Immediately",
    audience: "Student who asked",
    type: "Message",
    channels: ["Portal"],
    enabled: true,
    title: "Your question was answered",
    detail: "{{lesson}}: open the lesson's Q&A to read it.",
  },
  {
    key: "survey",
    label: "New survey",
    timing: "Immediately",
    audience: "Students it is for",
    type: "Announcement",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "Please answer: {{survey}}",
    detail: "Open until {{closes}}.",
  },
  {
    key: "marks",
    label: "Results published",
    timing: "Immediately",
    audience: "Students and parents",
    type: "Marks",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "Results published: {{exam}}",
    detail: "The result is in the portal.",
  },
  {
    key: "exam",
    label: "Exam scheduled, moved or cancelled",
    timing: "Immediately",
    audience: "Students, parents, trainers and invigilators",
    type: "Class",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "{{exam}} exam {{change}}",
    detail: "{{details}}",
  },
  {
    key: "certificate",
    label: "Certificate issued, re-issued or cancelled",
    timing: "Immediately",
    audience: "Student and parents",
    type: "Marks",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "Certificate {{change}}: {{course_name}}",
    detail: "{{certificate_number}} for {{student_name}}. {{details}}",
  },
  {
    key: "question-asked",
    label: "Student asked about a lesson",
    timing: "Immediately",
    audience: "The student's trainers",
    type: "Message",
    channels: ["Portal"],
    enabled: true,
    title: "{{student_name}} asked a question",
    detail: "{{lesson}}: answer it under Lessons, Questions.",
  },
  {
    key: "work-reviewed",
    label: "Marks, quiz or results approved or returned",
    timing: "Immediately",
    audience: "Trainer",
    type: "Marks",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "{{work}}: {{result}}",
    detail: "{{note}}",
  },
  {
    key: "approval-needed",
    label: "Marks, quiz or results waiting for approval",
    timing: "Immediately",
    audience: "Coordinators and admins",
    type: "Marks",
    channels: ["Portal"],
    enabled: true,
    title: "{{work}} waiting for approval",
    detail: "{{batch_code}}, sent by {{from}}.",
  },
  {
    key: "attendance",
    label: "Attendance below 75%",
    timing: "Weekly, while it stays below",
    audience: "Students on a running batch",
    type: "Attendance",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "Attendance is {{attendance}}%",
    detail: "Attendance is below 75%. Please contact the coordinator.",
  },
  {
    key: "fee-due",
    label: "Fee instalment due",
    timing: "3 days before and on the due date",
    audience: "Student and guardian",
    type: "Fees",
    channels: ["Portal", "Email"],
    enabled: true,
    title: "Instalment of {{amount}} due {{due_date}}",
    detail:
      "For {{student_name}}. Pay at the accounts office or by bank transfer.",
  },
  {
    key: "fee-overdue",
    label: "Fee overdue",
    timing: "Every 7 days",
    audience: "Student and guardian",
    type: "Fees",
    channels: ["Portal", "Email"],
    enabled: false,
    title: "Fee of {{amount}} is overdue",
    detail: "For {{student_name}}. It was due on {{due_date}}.",
  },
]

export const ruleDefinition = (key: string) =>
  notificationRuleCatalogue.find((r) => r.key === key)

// ---------- Templates ----------

export type Template = {
  id: string
  name: string
  channel: "Email" | "SMS" | "WhatsApp"
  subject?: string
  body: string
  variables: string[]
}

/** Variables a template may use, with a sample value for the preview. */
export const sampleValues: Record<string, string> = {
  student_name: "Hamza Ali",
  course_name: "HNC in Computing & IT",
  batch_code: "HNC Computing C1",
  login_link: "https://erp-blue-ocean.vercel.app/set-password",
  first_class: "Mon 21 Sep, 09:00",
  amount: "Rs 89,000",
  due_date: "5 Nov 2026",
  attendance: "71",
  old_time: "Fri 30 Oct 17:00",
  new_time: "Sat 31 Oct 10:00",
  reason: "Room needed for the mock exam",
  change: "Fri 30 Oct 17:00 moved to Sat 31 Oct 10:00",
  unit: "Networking",
  grade: "Merit",
  score: "72",
  assignment: "Network design report",
  exam: "Networking final",
  quiz: "Networking basics",
  opens: "2 Nov 2026",
  closes: "9 Nov 2026",
  survey: "Course feedback",
  lesson: "Subnetting",
  work: "Networking marks",
  result: "returned to you",
  note: "Add feedback for the Refer grades.",
  from: "Usman Tariq",
  details: "2 Nov 2026 10:00–12:00 · Hall A",
  certificate_number: "BO-CERT-26-0041",
}

export const templateVariables = Object.keys(sampleValues)

/** Plain names for the variables, grouped the way people look for them. */
export const variableGroups: {
  title: string
  variables: { key: string; label: string }[]
}[] = [
  {
    title: "Student & course",
    variables: [
      { key: "student_name", label: "Student name" },
      { key: "course_name", label: "Course" },
      { key: "batch_code", label: "Batch" },
      { key: "login_link", label: "Login link" },
    ],
  },
  {
    title: "Fees",
    variables: [
      { key: "amount", label: "Amount" },
      { key: "due_date", label: "Due date" },
    ],
  },
  {
    title: "Classes",
    variables: [
      { key: "first_class", label: "First class" },
      { key: "old_time", label: "Old time" },
      { key: "new_time", label: "New time" },
      { key: "change", label: "Change" },
      { key: "reason", label: "Reason" },
      { key: "attendance", label: "Attendance %" },
    ],
  },
  {
    title: "Results",
    variables: [
      { key: "unit", label: "Unit" },
      { key: "assignment", label: "Assignment" },
      { key: "quiz", label: "Quiz" },
      { key: "lesson", label: "Lesson" },
      { key: "exam", label: "Exam" },
      { key: "score", label: "Score" },
      { key: "grade", label: "Grade" },
      { key: "details", label: "Exam or certificate details" },
      { key: "certificate_number", label: "Certificate number" },
    ],
  },
  {
    title: "Dates & approval",
    variables: [
      { key: "opens", label: "Opens" },
      { key: "closes", label: "Closes" },
      { key: "survey", label: "Survey" },
      { key: "work", label: "Work reviewed" },
      { key: "result", label: "Approved or returned" },
      { key: "note", label: "Coordinator's note" },
      { key: "from", label: "Sent by" },
    ],
  },
]

/** The `{{variables}}` a text uses. */
export const variablesIn = (text: string) => [
  ...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1])),
]

/** Fills known variables; unknown ones stay visible as `{{name}}`. */
export const fillTemplate = (text: string, values: Record<string, string>) =>
  text.replace(/\{\{\s*(\w+)\s*\}\}/g, (all, key: string) =>
    key in values ? values[key] : all,
  )

// ---------- Events ----------

export type EventKind =
  "Orientation" | "Workshop" | "Seminar" | "Graduation" | "Parent meeting"

export const EVENT_KINDS: EventKind[] = [
  "Orientation",
  "Workshop",
  "Seminar",
  "Graduation",
  "Parent meeting",
]

export type CampusEvent = {
  id: string
  title: string
  date: string
  start: string
  end: string
  location: string
  audience: string
  description: string
  rsvp: boolean
  capacity?: number
  kind: EventKind
  /** Why it was called off; undefined while it is on. */
  cancelled?: string
}

/** How far along an event is, by the campus clock ("YYYY-MM-DD HH:MM"). */
export function eventStage(
  e: Pick<CampusEvent, "date" | "start" | "end" | "cancelled">,
  now: string,
): "Cancelled" | "Upcoming" | "On now" | "Held" {
  if (e.cancelled !== undefined) return "Cancelled"
  if (now < `${e.date} ${e.start}`) return "Upcoming"
  return now < `${e.date} ${e.end}` ? "On now" : "Held"
}

export type EventAudienceKind = "Everyone" | "Staff" | "Course" | "Batch"

/** An event with its RSVP count and, for the viewer, their own answer. */
export type EventCard = CampusEvent & {
  audienceKind: EventAudienceKind
  audienceRef: string | null
  going: number
  myAnswer?: Rsvp["answer"]
}

export type Rsvp = {
  personId: string
  name: string
  sub: string
  answer: "Going" | "Maybe" | "Not going"
  attended: boolean | null
}

// ---------- Messages & tickets ----------

export type Message = { from: string; body: string; at: string }

/** Someone the viewer may message (a user id with name and role). */
export type Contact = { id: string; name: string; role: string }

/** Message bodies are 1–5000 characters. */
export const MESSAGE_MAX = 5000
export type Thread = {
  id: string
  with: string
  withRole: string
  subject: string
  messages: Message[]
  unread: number
}

export type TicketStatus = "Open" | "In progress" | "Waiting" | "Resolved"
export const TICKET_CATEGORIES = [
  "Login & account",
  "Fees",
  "Classes",
  "Technical",
  "Certificates",
  "Other",
] as const

export type TicketCategory =
  | "Login & account"
  | "Fees"
  | "Classes"
  | "Technical"
  | "Certificates"
  | "Other"
export type Ticket = {
  id: string
  subject: string
  category: TicketCategory
  priority: "Low" | "Normal" | "High"
  status: TicketStatus
  raisedBy: string
  raisedByRole: "Student" | "Trainer" | "Parent" | "Staff"
  assignee?: string
  assigneeId?: string
  created: string
  updated: string
  replies: Message[]
}
