import { batches } from "@/lib/mock/academics"
import { events as calendarEvents } from "@/lib/mock/calendar"
import { students, trainers } from "@/lib/mock/people"
import { TODAY, addDays } from "@/lib/time"

// Communication sample data (plan modules 10, 11 & 15).

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
}

// ---------- Announcements ----------

export type Audience =
  | { kind: "Everyone" }
  | { kind: "Role"; value: "Students" | "Trainers" | "Staff" | "Parents" }
  | { kind: "Course"; value: string }
  | { kind: "Batch"; value: string }

export type Channel = "Portal" | "Email" | "WhatsApp" | "SMS"

export type Announcement = {
  id: string
  title: string
  body: string
  author: string
  audience: Audience
  channels: Channel[]
  pinned: boolean
  status: "Sent" | "Scheduled" | "Draft"
  sendAt: string
  recipients: number
  reads: number
}

export const audienceLabel = (a: Audience) =>
  a.kind === "Everyone" ? "Everyone" : a.value

export const announcements: Announcement[] = [
  {
    id: "an-1",
    title: "Graduation ceremony on 15 November",
    body: "Our 2026 graduation ceremony is on Sunday 15 November at 4 pm in the Seminar Hall. Graduates may bring two guests. Please RSVP from the Events page by 10 November.",
    author: "Ayesha Khan",
    audience: { kind: "Everyone" },
    channels: ["Portal", "Email"],
    pinned: true,
    status: "Sent",
    sendAt: addDays(TODAY, -1),
    recipients: 48,
    reads: 37,
  },
  {
    id: "an-2",
    title: "Fee instalment 2 due on 5 November",
    body: "A reminder that instalment 2 for the Fall 2026 intake is due on 5 November. Pay at the accounts office or by bank transfer and keep your receipt.",
    author: "Imran Butt",
    audience: { kind: "Role", value: "Students" },
    channels: ["Portal", "Email"],
    pinned: false,
    status: "Sent",
    sendAt: addDays(TODAY, -2),
    recipients: 28,
    reads: 19,
  },
  {
    id: "an-3",
    title: "Lab 2 closed on Saturday morning",
    body: "Computer Lab 2 is closed on Saturday 31 October until 12:00 for maintenance. HNC Computing C2 meets online that day — the join link is in your timetable.",
    author: "Kamran Yousaf",
    audience: { kind: "Batch", value: "HNC Computing C2" },
    channels: ["Portal", "Email", "WhatsApp"],
    pinned: false,
    status: "Sent",
    sendAt: addDays(TODAY, -3),
    recipients: 4,
    reads: 4,
  },
  {
    id: "an-4",
    title: "Library open late during exam weeks",
    body: "From 9 November the library stays open until 9 pm on weekdays.",
    author: "Mehwish Akram",
    audience: { kind: "Everyone" },
    channels: ["Portal"],
    pinned: false,
    status: "Scheduled",
    sendAt: addDays(TODAY, 6),
    recipients: 48,
    reads: 0,
  },
  {
    id: "an-5",
    title: "Database Design: submission tips",
    body: "Upload one PDF, include your ERD, and label tables clearly. Late work is flagged automatically.",
    author: "Usman Tariq",
    audience: { kind: "Batch", value: "HNC Computing C1" },
    channels: ["Portal"],
    pinned: false,
    status: "Sent",
    sendAt: addDays(TODAY, -1),
    recipients: 3,
    reads: 2,
  },
  {
    id: "an-6",
    title: "Trainer meeting on Friday",
    body: "Short trainer meeting on Friday at 13:00 in Room 4 to plan mock exams.",
    author: "Dr. Saima Rauf",
    audience: { kind: "Role", value: "Trainers" },
    channels: ["Portal", "Email"],
    pinned: false,
    status: "Draft",
    sendAt: addDays(TODAY, 1),
    recipients: 6,
    reads: 0,
  },
]

/** Read receipts: who has opened an announcement (mock). */
export function readReceipts(a: Announcement) {
  const pool =
    a.audience.kind === "Role" && a.audience.value === "Trainers"
      ? trainers.map((t) => ({ id: t.id, name: t.name, sub: "Trainer" }))
      : students
          .filter((s) => {
            const aud = a.audience
            return (
              aud.kind !== "Batch" ||
              batches.find((b) => b.code === aud.value)?.id === s.batchId
            )
          })
          .map((s) => ({ id: s.id, name: s.name, sub: s.id }))
  return pool.slice(0, Math.max(a.recipients, 1)).map((p, i) => ({
    ...p,
    readAt:
      i < a.reads
        ? `${addDays(a.sendAt, hash(p.id) % 2)} ${String(8 + (hash(p.id) % 12)).padStart(2, "0")}:${String(hash(a.id + p.id) % 60).padStart(2, "0")}`
        : null,
  }))
}

// ---------- Notifications ----------

export type NotificationType =
  | "Class"
  | "Assignment"
  | "Quiz"
  | "Marks"
  | "Fees"
  | "Announcement"
  | "Attendance"
  | "Event"

export type AppNotification = {
  id: string
  type: NotificationType
  title: string
  detail: string
  at: string
  unread: boolean
  href?: string
}

export const notificationFeed: Record<
  "admin" | "trainer" | "student" | "platform",
  AppNotification[]
> = {
  admin: [
    {
      id: "a1",
      type: "Fees",
      title: "12 instalments overdue",
      detail: "PKR 1.12M across 4 programmes",
      at: `${TODAY} 10:50`,
      unread: true,
      href: "/admin/finance/dues",
    },
    {
      id: "a2",
      type: "Attendance",
      title: "HND Business B2 below 75%",
      detail: "3 students need an alert",
      at: `${TODAY} 10:05`,
      unread: true,
      href: "/admin/attendance",
    },
    {
      id: "a3",
      type: "Quiz",
      title: "2 quizzes waiting for approval",
      detail: "Databases: keys and normal forms; Marketing mix check",
      at: `${TODAY} 08:30`,
      unread: true,
      href: "/admin/quizzes",
    },
    {
      id: "a4",
      type: "Marks",
      title: "Unit marks sent for approval",
      detail: "Networking · HNC Computing C1",
      at: `${addDays(TODAY, -1)} 16:12`,
      unread: false,
      href: "/admin/quizzes",
    },
    {
      id: "a5",
      type: "Event",
      title: "48 RSVPs for the graduation ceremony",
      detail: "15 November · Seminar Hall",
      at: `${addDays(TODAY, -1)} 12:40`,
      unread: false,
      href: "/admin/events",
    },
    {
      id: "a6",
      type: "Class",
      title: "Class cancelled",
      detail: "HNC Business B1 · 20 Oct · trainer unwell",
      at: `${addDays(TODAY, -8)} 09:00`,
      unread: false,
      href: "/admin/classes",
    },
  ],
  trainer: [
    {
      id: "t1",
      type: "Class",
      title: "HNC Computing C1 starts at 09:00",
      detail: "Computer Lab 2",
      at: `${TODAY} 08:30`,
      unread: true,
      href: "/trainer",
    },
    {
      id: "t2",
      type: "Assignment",
      title: "3 new submissions for Database Design",
      detail: "HNC Computing C1",
      at: `${TODAY} 07:55`,
      unread: true,
      href: "/trainer/assignments",
    },
    {
      id: "t3",
      type: "Marks",
      title: "Security marks returned",
      detail: "Coordinator asked for feedback on Refer grades",
      at: `${addDays(TODAY, -2)} 15:20`,
      unread: false,
      href: "/trainer/marks",
    },
    {
      id: "t4",
      type: "Announcement",
      title: "Trainer meeting on Friday",
      detail: "13:00 · Room 4",
      at: `${addDays(TODAY, -1)} 11:00`,
      unread: false,
    },
  ],
  student: [
    {
      id: "s1",
      type: "Quiz",
      title: "Quiz open: Networking Basics",
      detail: "Closes 30 Oct · 15 minutes",
      at: `${addDays(TODAY, -1)} 09:00`,
      unread: true,
      href: "/student/quizzes",
    },
    {
      id: "s2",
      type: "Assignment",
      title: "Database Design due 30 Oct",
      detail: "Upload one PDF",
      at: `${TODAY} 08:00`,
      unread: true,
      href: "/student/assignments",
    },
    {
      id: "s3",
      type: "Fees",
      title: "Instalment 2 due 5 Nov",
      detail: "Rs 89,000",
      at: `${addDays(TODAY, -2)} 10:00`,
      unread: false,
      href: "/student/fees",
    },
    {
      id: "s4",
      type: "Announcement",
      title: "Graduation ceremony on 15 November",
      detail: "RSVP from Events",
      at: `${addDays(TODAY, -1)} 12:00`,
      unread: false,
      href: "/student/events",
    },
    {
      id: "s5",
      type: "Class",
      title: "Saturday class moved online",
      detail: "Lab 2 maintenance",
      at: `${addDays(TODAY, -3)} 17:30`,
      unread: false,
      href: "/student/timetable",
    },
  ],
  platform: [
    {
      id: "p1",
      type: "Fees",
      title: "Apex College invoice overdue",
      detail: "October subscription · 7 days late",
      at: `${TODAY} 09:10`,
      unread: true,
      href: "/platform/billing",
    },
    {
      id: "p2",
      type: "Announcement",
      title: "SkillUp Coaching trial ends soon",
      detail: "13 days left on the Starter trial",
      at: `${TODAY} 08:00`,
      unread: true,
      href: "/platform/institutes/skillup",
    },
    {
      id: "p3",
      type: "Event",
      title: "New support ticket (High)",
      detail: "Green Valley: fee challan print cut off",
      at: `${addDays(TODAY, -1)} 16:40`,
      unread: false,
      href: "/platform/support",
    },
  ],
}

export type NotificationRule = {
  id: string
  event: string
  when: string
  audience: string
  channels: Channel[]
  enabled: boolean
}

export const notificationRules: NotificationRule[] = [
  {
    id: "r-class-change",
    event: "Class rescheduled or cancelled",
    when: "Immediately",
    audience: "Students, parents, trainer",
    channels: ["Portal", "Email", "WhatsApp"],
    enabled: true,
  },
  {
    id: "r-class-reminder",
    event: "Class starting soon",
    when: "30 minutes before",
    audience: "Students, trainer",
    channels: ["Portal"],
    enabled: true,
  },
  {
    id: "r-assignment",
    event: "New assignment published",
    when: "Immediately",
    audience: "Batch students",
    channels: ["Portal", "Email"],
    enabled: true,
  },
  {
    id: "r-assignment-due",
    event: "Assignment due tomorrow",
    when: "1 day before",
    audience: "Students who have not submitted",
    channels: ["Portal", "Email"],
    enabled: true,
  },
  {
    id: "r-quiz",
    event: "Quiz opens",
    when: "At open time",
    audience: "Batch students",
    channels: ["Portal", "Email"],
    enabled: true,
  },
  {
    id: "r-marks",
    event: "Marks published",
    when: "Immediately",
    audience: "Students, parents",
    channels: ["Portal", "Email"],
    enabled: true,
  },
  {
    id: "r-attendance",
    event: "Attendance below 75%",
    when: "Daily at 18:00",
    audience: "Student, parent, coordinator",
    channels: ["Portal", "Email", "SMS"],
    enabled: true,
  },
  {
    id: "r-fee-due",
    event: "Fee instalment due",
    when: "3 days before and on the due date",
    audience: "Student, parent",
    channels: ["Portal", "Email", "SMS"],
    enabled: true,
  },
  {
    id: "r-fee-overdue",
    event: "Fee overdue",
    when: "Every 7 days",
    audience: "Student, parent, accounts",
    channels: ["Portal", "Email"],
    enabled: false,
  },
]

// ---------- Events ----------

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
  kind: "Orientation" | "Workshop" | "Seminar" | "Graduation" | "Parent meeting"
}

const kinds: Record<string, CampusEvent["kind"]> = {
  "ev-workshop": "Workshop",
  "ev-ptm": "Parent meeting",
  "ev-graduation": "Graduation",
  "ev-uk": "Seminar",
  "ev-orientation": "Orientation",
  "ev-induction": "Orientation",
}

export const campusEvents: CampusEvent[] = calendarEvents.map((e) => ({
  id: e.id,
  title: e.name,
  date: e.date,
  start: e.start,
  end: e.end,
  location:
    e.id === "ev-uk"
      ? "Online · Zoom"
      : e.id === "ev-graduation"
        ? "Seminar Hall"
        : "Room 4",
  audience: e.audience,
  description:
    e.id === "ev-graduation"
      ? "Certificates are presented to the 2026 graduates, followed by tea. Graduates may bring two guests."
      : e.id === "ev-uk"
        ? "Admissions advisers explain final-year top-up options in the UK after the HND, with entry requirements and costs."
        : "Hands-on session with the Blue Ocean careers team. Bring your current CV.",
  rsvp: e.id !== "ev-ptm",
  capacity:
    e.id === "ev-workshop" ? 40 : e.id === "ev-graduation" ? 150 : undefined,
  kind: kinds[e.id] ?? "Workshop",
}))

export const eventById = (id: string) => campusEvents.find((e) => e.id === id)

export type Rsvp = {
  personId: string
  name: string
  sub: string
  answer: "Going" | "Maybe" | "Not going"
  attended: boolean | null
}

export function rsvpsFor(e: CampusEvent): Rsvp[] {
  return students.slice(0, 18).map((s) => {
    const r = hash(e.id + s.id) % 10
    const answer = r < 6 ? "Going" : r < 8 ? "Maybe" : "Not going"
    return {
      personId: s.id,
      name: s.name,
      sub: s.id,
      answer,
      attended: e.date < TODAY && answer === "Going" ? r % 5 !== 0 : null,
    }
  })
}

// ---------- Messages ----------

export type Message = { from: string; body: string; at: string }
export type Thread = {
  id: string
  with: string
  withRole: string
  subject: string
  messages: Message[]
  unread: number
}

export const threads: Thread[] = [
  {
    id: "th-1",
    with: "Usman Tariq",
    withRole: "Trainer",
    subject: "Lab 2 on Saturday",
    unread: 1,
    messages: [
      {
        from: "Usman Tariq",
        body: "Salaam, is Lab 2 free on Saturday morning? C2 needs it for the programming practical.",
        at: `${addDays(TODAY, -1)} 16:02`,
      },
      {
        from: "me",
        body: "Maintenance until 12:00, sorry. You could run the session online — the Zoom room is free.",
        at: `${addDays(TODAY, -1)} 16:20`,
      },
      {
        from: "Usman Tariq",
        body: "Okay, I'll move it online and post an announcement to the batch.",
        at: `${TODAY} 08:41`,
      },
    ],
  },
  {
    id: "th-2",
    with: "Tariq Ali (parent)",
    withRole: "Parent",
    subject: "Hamza's attendance",
    unread: 0,
    messages: [
      {
        from: "Tariq Ali (parent)",
        body: "I got an attendance alert for Hamza. Can you share which classes he missed?",
        at: `${addDays(TODAY, -2)} 19:10`,
      },
      {
        from: "me",
        body: "Of course — he missed two Database Design classes this month. The details are in the parent portal under Attendance.",
        at: `${addDays(TODAY, -1)} 09:15`,
      },
    ],
  },
  {
    id: "th-3",
    with: "Imran Butt",
    withRole: "Accounts",
    subject: "Scholarship approvals",
    unread: 2,
    messages: [
      {
        from: "Imran Butt",
        body: "Two 20% merit scholarships are waiting for your approval.",
        at: `${TODAY} 09:30`,
      },
      {
        from: "Imran Butt",
        body: "Both students have results above 80% last term.",
        at: `${TODAY} 09:31`,
      },
    ],
  },
]

// ---------- Support tickets ----------

export type TicketStatus = "Open" | "In progress" | "Waiting" | "Resolved"
export type Ticket = {
  id: string
  subject: string
  category:
    | "Login & account"
    | "Fees"
    | "Classes"
    | "Technical"
    | "Certificates"
    | "Other"
  priority: "Low" | "Normal" | "High"
  status: TicketStatus
  raisedBy: string
  raisedByRole: "Student" | "Trainer" | "Parent"
  assignee?: string
  created: string
  updated: string
  replies: Message[]
}

export const tickets: Ticket[] = [
  {
    id: "TCK-1042",
    subject: "Cannot see the recording for 26 Oct",
    category: "Classes",
    priority: "Normal",
    status: "Open",
    raisedBy: "Hamza Ali",
    raisedByRole: "Student",
    created: `${TODAY} 08:12`,
    updated: `${TODAY} 08:12`,
    replies: [
      {
        from: "Hamza Ali",
        body: "The recording link for Monday's Database Design class says access denied.",
        at: `${TODAY} 08:12`,
      },
    ],
  },
  {
    id: "TCK-1041",
    subject: "Receipt not received for instalment 1",
    category: "Fees",
    priority: "High",
    status: "In progress",
    raisedBy: "Zainab Iqbal",
    raisedByRole: "Student",
    assignee: "Imran Butt",
    created: `${addDays(TODAY, -1)} 14:30`,
    updated: `${TODAY} 09:05`,
    replies: [
      {
        from: "Zainab Iqbal",
        body: "I paid instalment 1 in cash on 21 Sep but there is no receipt in my portal.",
        at: `${addDays(TODAY, -1)} 14:30`,
      },
      {
        from: "Imran Butt",
        body: "Thanks — I found the payment. The receipt will appear today.",
        at: `${TODAY} 09:05`,
      },
    ],
  },
  {
    id: "TCK-1040",
    subject: "Quiz timer ran out early",
    category: "Technical",
    priority: "Normal",
    status: "Waiting",
    raisedBy: "Omer Farooq",
    raisedByRole: "Student",
    assignee: "Waqas Anjum",
    created: `${addDays(TODAY, -2)} 11:00`,
    updated: `${addDays(TODAY, -1)} 10:00`,
    replies: [
      {
        from: "Omer Farooq",
        body: "The quiz submitted after 10 minutes instead of 15.",
        at: `${addDays(TODAY, -2)} 11:00`,
      },
      {
        from: "Waqas Anjum",
        body: "Which browser and device were you using? A screenshot would help.",
        at: `${addDays(TODAY, -1)} 10:00`,
      },
    ],
  },
  {
    id: "TCK-1039",
    subject: "Need access to HND Computing D1 as co-trainer",
    category: "Login & account",
    priority: "Normal",
    status: "Resolved",
    raisedBy: "Bilal Ahmed",
    raisedByRole: "Trainer",
    assignee: "Kamran Yousaf",
    created: `${addDays(TODAY, -5)} 09:20`,
    updated: `${addDays(TODAY, -4)} 12:00`,
    replies: [
      {
        from: "Bilal Ahmed",
        body: "I'm co-teaching D1 but cannot see the batch.",
        at: `${addDays(TODAY, -5)} 09:20`,
      },
      {
        from: "Kamran Yousaf",
        body: "Added you as co-trainer. Please sign out and in again.",
        at: `${addDays(TODAY, -4)} 12:00`,
      },
    ],
  },
  {
    id: "TCK-1038",
    subject: "Certificate name spelling",
    category: "Certificates",
    priority: "Low",
    status: "Open",
    raisedBy: "Laiba Aslam",
    raisedByRole: "Student",
    created: `${addDays(TODAY, -3)} 17:45`,
    updated: `${addDays(TODAY, -3)} 17:45`,
    replies: [
      {
        from: "Laiba Aslam",
        body: "My name should be Laiba Aslam Khan on the certificate.",
        at: `${addDays(TODAY, -3)} 17:45`,
      },
    ],
  },
]

export const ticketById = (id: string) => tickets.find((t) => t.id === id)

// ---------- Email & message templates ----------

export type Template = {
  id: string
  name: string
  channel: "Email" | "SMS" | "WhatsApp"
  subject?: string
  body: string
  variables: string[]
}

export const templates: Template[] = [
  {
    id: "tpl-welcome",
    name: "Welcome & login details",
    channel: "Email",
    subject: "Welcome to Blue Ocean Campus, {{student_name}}",
    body: "Dear {{student_name}},\n\nWelcome to {{course_name}} ({{batch_code}}). Set your password here: {{login_link}}\n\nYour first class is on {{first_class}}.\n\nBlue Ocean International Qualifications",
    variables: [
      "student_name",
      "course_name",
      "batch_code",
      "login_link",
      "first_class",
    ],
  },
  {
    id: "tpl-fee-due",
    name: "Fee instalment due",
    channel: "Email",
    subject: "Instalment due on {{due_date}}",
    body: "Dear {{student_name}},\n\nYour instalment of {{amount}} is due on {{due_date}}. You can pay at the accounts office or by bank transfer.\n\nThank you.",
    variables: ["student_name", "amount", "due_date"],
  },
  {
    id: "tpl-attendance",
    name: "Attendance warning",
    channel: "SMS",
    body: "Blue Ocean: {{student_name}}'s attendance is {{attendance}}% (below 75%). Please contact the coordinator.",
    variables: ["student_name", "attendance"],
  },
  {
    id: "tpl-class-change",
    name: "Class changed",
    channel: "WhatsApp",
    body: "{{batch_code}}: the class on {{old_time}} is moved to {{new_time}}. Reason: {{reason}}",
    variables: ["batch_code", "old_time", "new_time", "reason"],
  },
  {
    id: "tpl-marks",
    name: "Marks published",
    channel: "Email",
    subject: "Your results for {{unit}}",
    body: "Dear {{student_name}},\n\nYour result for {{unit}} is {{grade}} ({{score}}%). Read your feedback in the portal.",
    variables: ["student_name", "unit", "grade", "score"],
  },
]

export const sampleValues: Record<string, string> = {
  student_name: "Hamza Ali",
  course_name: "HNC in Computing & IT",
  batch_code: "HNC Computing C1",
  login_link: "https://campus.studyblueocean.com/set-password",
  first_class: "Mon 21 Sep, 09:00",
  amount: "Rs 89,000",
  due_date: "5 Nov 2026",
  attendance: "71",
  old_time: "Fri 30 Oct 17:00",
  new_time: "Sat 31 Oct 10:00",
  reason: "Room needed for the mock exam",
  unit: "Networking",
  grade: "Merit",
  score: "72",
}
