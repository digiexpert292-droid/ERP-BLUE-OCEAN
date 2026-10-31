import type {
  AccessLevel,
  ModuleKey,
  PlatformRole,
  RoleKey,
  TrainerPermissionKey,
} from "@/lib/rbac"

// Mock accounts for the frontend-first build. These are local test values only;
// real sign-in (hashed passwords, sessions) arrives with the backend phase.
export const DEMO_PASSWORD = "Demo@1234"
export const DEMO_OTP = "246810"

export type MockUser = {
  id: string
  name: string
  email: string
  phone: string
  role: RoleKey
  status: "Active" | "Invited" | "Deactivated"
  lastLogin: string
  twoFactor: boolean
  overrides?: Partial<Record<ModuleKey, AccessLevel>>
  switches?: Partial<Record<TrainerPermissionKey, boolean>>
  batches?: string[]
}

export const users: MockUser[] = [
  {
    id: "U-001",
    name: "Ayesha Khan",
    email: "admin@studyblueocean.com",
    phone: "+92 300 1112233",
    role: "super_admin",
    status: "Active",
    lastLogin: "Today, 08:41",
    twoFactor: true,
  },
  {
    id: "U-002",
    name: "Kamran Yousaf",
    email: "office@studyblueocean.com",
    phone: "+92 301 2223344",
    role: "admin",
    status: "Active",
    lastLogin: "Today, 09:02",
    twoFactor: true,
  },
  {
    id: "U-003",
    name: "Dr. Saima Rauf",
    email: "academics@studyblueocean.com",
    phone: "+92 302 3334455",
    role: "coordinator",
    status: "Active",
    lastLogin: "Today, 08:15",
    twoFactor: true,
  },
  {
    id: "U-004",
    name: "Imran Butt",
    email: "accounts@studyblueocean.com",
    phone: "+92 303 4445566",
    role: "accounts",
    status: "Active",
    lastLogin: "Yesterday, 17:30",
    twoFactor: true,
    overrides: { reports: "view" },
  },
  {
    id: "U-005",
    name: "Mehwish Akram",
    email: "frontdesk@studyblueocean.com",
    phone: "+92 304 5556677",
    role: "front_desk",
    status: "Active",
    lastLogin: "Today, 09:10",
    twoFactor: false,
  },
  {
    id: "U-006",
    name: "Rabia Nasir",
    email: "hr@studyblueocean.com",
    phone: "+92 305 6667788",
    role: "hr",
    status: "Active",
    lastLogin: "2 days ago",
    twoFactor: true,
  },
  {
    id: "U-007",
    name: "Usman Tariq",
    email: "usman@studyblueocean.com",
    phone: "+92 306 7778899",
    role: "trainer",
    status: "Active",
    lastLogin: "Today, 08:55",
    twoFactor: true,
    batches: ["HNC Computing C1", "HNC Computing C2", "HND Computing D1"],
    switches: { "classes.schedule": true },
  },
  {
    id: "U-008",
    name: "Sana Malik",
    email: "sana@studyblueocean.com",
    phone: "+92 307 8889900",
    role: "trainer",
    status: "Active",
    lastLogin: "Today, 10:20",
    twoFactor: true,
    batches: ["HND Business B2"],
  },
  {
    id: "U-009",
    name: "Dr. Faisal Riaz",
    email: "faisal@studyblueocean.com",
    phone: "+92 308 9990011",
    role: "trainer",
    status: "Active",
    lastLogin: "Yesterday, 19:05",
    twoFactor: false,
    batches: ["BTEC L3 Health H1"],
    switches: { "lessons.manage": false, "marks.edit": false },
  },
  {
    id: "U-010",
    name: "Nadia Hussain",
    email: "nadia@studyblueocean.com",
    phone: "+34 612 345 678",
    role: "trainer",
    status: "Invited",
    lastLogin: "Never",
    twoFactor: false,
    batches: ["L7 Strategic Mgmt M1"],
  },
  {
    id: "U-011",
    name: "Hamza Ali",
    email: "hamza.ali@student.bo",
    phone: "+92 321 1234567",
    role: "student",
    status: "Active",
    lastLogin: "Today, 07:58",
    twoFactor: false,
  },
  {
    id: "U-012",
    name: "Areeba Noor",
    email: "areeba.noor@student.bo",
    phone: "+92 322 2345678",
    role: "student",
    status: "Active",
    lastLogin: "Today, 09:30",
    twoFactor: false,
  },
  {
    id: "U-013",
    name: "Saad Mehmood",
    email: "saad.m@student.bo",
    phone: "+966 55 123 4567",
    role: "student",
    status: "Deactivated",
    lastLogin: "3 weeks ago",
    twoFactor: false,
  },
  {
    id: "U-014",
    name: "Tariq Ali (parent)",
    email: "tariq.ali@gmail.example",
    phone: "+92 333 7654321",
    role: "parent",
    status: "Active",
    lastLogin: "4 days ago",
    twoFactor: false,
  },
]

/** One quick-fill account per portal on the sign-in page. */
export const demoAccounts = [
  { label: "Super Admin", email: "admin@studyblueocean.com" },
  { label: "Trainer", email: "usman@studyblueocean.com" },
  { label: "Student", email: "hamza.ali@student.bo" },
  { label: "Platform owner", email: "owner@campus.studyblueocean.com" },
]

/** Product-owner team (the platform console), kept apart from institute users. */
export type PlatformUser = {
  id: string
  name: string
  email: string
  phone: string
  role: PlatformRole
  status: "Active" | "Invited" | "Deactivated"
  twoFactor: boolean
}

export const platformUsers: PlatformUser[] = [
  {
    id: "P-001",
    name: "Sohaib Akram",
    email: "owner@campus.studyblueocean.com",
    phone: "+92 300 1112233",
    role: "platform_owner",
    status: "Active",
    twoFactor: true,
  },
  {
    id: "P-002",
    name: "Zara Malik",
    email: "support@campus.studyblueocean.com",
    phone: "+92 300 2223344",
    role: "platform_support",
    status: "Active",
    twoFactor: true,
  },
  {
    id: "P-003",
    name: "Hassan Raza",
    email: "billing@campus.studyblueocean.com",
    phone: "+92 300 3334455",
    role: "platform_billing",
    status: "Active",
    twoFactor: true,
  },
]

export const anyUserById = (id: string) =>
  users.find((u) => u.id === id) ?? platformUsers.find((u) => u.id === id)

export function findUserByLogin(login: string) {
  const value = login.trim().toLowerCase()
  const digits = value.replace(/\D/g, "")
  return [...users, ...platformUsers].find(
    (u) =>
      u.email === value ||
      (digits.length >= 10 &&
        u.phone.replace(/\D/g, "").endsWith(digits.slice(-10))),
  )
}

export type AuditEntry = {
  id: string
  time: string
  user: string
  action:
    | "Created"
    | "Updated"
    | "Deleted"
    | "Approved"
    | "Published"
    | "Permission changed"
  module: string
  record: string
  detail: string
  ip: string
}

export const auditLog: AuditEntry[] = [
  {
    id: "A-1048",
    time: "29 Oct 2026, 10:42",
    user: "Ayesha Khan",
    action: "Permission changed",
    module: "Users & roles",
    record: "Usman Tariq",
    detail: "Turned on “Schedule or reschedule classes”",
    ip: "39.45.12.8",
  },
  {
    id: "A-1047",
    time: "29 Oct 2026, 10:15",
    user: "Imran Butt",
    action: "Created",
    module: "Fees & payments",
    record: "RCPT-2026-0912",
    detail: "Payment PKR 45,000 · Hamza Ali · cash",
    ip: "39.45.12.20",
  },
  {
    id: "A-1046",
    time: "29 Oct 2026, 09:58",
    user: "Usman Tariq",
    action: "Updated",
    module: "Attendance",
    record: "HNC Computing C1 · 28 Oct",
    detail: "Areeba Noor: Absent → Late",
    ip: "182.185.4.77",
  },
  {
    id: "A-1045",
    time: "29 Oct 2026, 09:31",
    user: "Dr. Saima Rauf",
    action: "Published",
    module: "Exams & results",
    record: "HND Business B2 · Unit 2",
    detail: "Results published to 21 students",
    ip: "39.45.12.11",
  },
  {
    id: "A-1044",
    time: "28 Oct 2026, 17:22",
    user: "Kamran Yousaf",
    action: "Approved",
    module: "Fees & payments",
    record: "DISC-0031",
    detail: "Scholarship 20% · Zainab Iqbal",
    ip: "39.45.12.9",
  },
  {
    id: "A-1043",
    time: "28 Oct 2026, 16:05",
    user: "Sana Malik",
    action: "Updated",
    module: "Exams & results",
    record: "HND Business B2 · Unit 3",
    detail: "Marks entered for 21 students (sent for approval)",
    ip: "119.160.98.3",
  },
  {
    id: "A-1042",
    time: "28 Oct 2026, 14:47",
    user: "Mehwish Akram",
    action: "Created",
    module: "Students & enrolment",
    record: "BO-2431",
    detail: "New student Areeba Noor · HNC Computing C1",
    ip: "39.45.12.31",
  },
  {
    id: "A-1041",
    time: "28 Oct 2026, 12:10",
    user: "Ayesha Khan",
    action: "Permission changed",
    module: "Users & roles",
    record: "Accounts Officer",
    detail: "Reports & dashboard: none → view for Imran Butt",
    ip: "39.45.12.8",
  },
  {
    id: "A-1040",
    time: "28 Oct 2026, 11:03",
    user: "Rabia Nasir",
    action: "Approved",
    module: "Staff & HR",
    record: "LV-0207",
    detail: "Leave 2–3 Nov · Hira Shah",
    ip: "39.45.12.40",
  },
  {
    id: "A-1039",
    time: "27 Oct 2026, 18:34",
    user: "Imran Butt",
    action: "Deleted",
    module: "Expenses & payroll",
    record: "EXP-0388",
    detail: "Duplicate expense removed (marketing)",
    ip: "39.45.12.20",
  },
  {
    id: "A-1038",
    time: "27 Oct 2026, 15:12",
    user: "Kamran Yousaf",
    action: "Updated",
    module: "Settings & audit log",
    record: "Grading rules",
    detail: "Merit threshold 60% → 65%",
    ip: "39.45.12.9",
  },
  {
    id: "A-1037",
    time: "27 Oct 2026, 09:20",
    user: "Dr. Saima Rauf",
    action: "Created",
    module: "Courses & batches",
    record: "HNC Engineering E1",
    detail: "Batch created · capacity 25 · Fall 2026",
    ip: "39.45.12.11",
  },
]

export type LoginEntry = {
  id: string
  time: string
  user: string
  role: string
  method: "Password" | "Password + 2FA"
  device: string
  location: string
  result: "Success" | "Failed" | "Locked"
}

export const loginHistory: LoginEntry[] = [
  {
    id: "L-5521",
    time: "29 Oct 2026, 10:20",
    user: "Sana Malik",
    role: "Trainer",
    method: "Password + 2FA",
    device: "Chrome · Windows",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5520",
    time: "29 Oct 2026, 09:30",
    user: "Areeba Noor",
    role: "Student",
    method: "Password",
    device: "Safari · iPhone",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5519",
    time: "29 Oct 2026, 09:12",
    user: "saad.m@student.bo",
    role: "Student",
    method: "Password",
    device: "Chrome · Android",
    location: "Riyadh, SA",
    result: "Locked",
  },
  {
    id: "L-5518",
    time: "29 Oct 2026, 09:10",
    user: "Mehwish Akram",
    role: "Front Desk",
    method: "Password",
    device: "Edge · Windows",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5517",
    time: "29 Oct 2026, 09:02",
    user: "Kamran Yousaf",
    role: "Admin",
    method: "Password + 2FA",
    device: "Chrome · macOS",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5516",
    time: "29 Oct 2026, 08:55",
    user: "Usman Tariq",
    role: "Trainer",
    method: "Password + 2FA",
    device: "Firefox · Windows",
    location: "Lahore, PK",
    result: "Success",
  },
  {
    id: "L-5515",
    time: "29 Oct 2026, 08:41",
    user: "Ayesha Khan",
    role: "Super Admin",
    method: "Password + 2FA",
    device: "Chrome · Windows",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5514",
    time: "29 Oct 2026, 08:40",
    user: "Ayesha Khan",
    role: "Super Admin",
    method: "Password",
    device: "Chrome · Windows",
    location: "Gujranwala, PK",
    result: "Failed",
  },
  {
    id: "L-5513",
    time: "29 Oct 2026, 08:15",
    user: "Dr. Saima Rauf",
    role: "Academic Coordinator",
    method: "Password + 2FA",
    device: "Chrome · Windows",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5512",
    time: "29 Oct 2026, 07:58",
    user: "Hamza Ali",
    role: "Student",
    method: "Password",
    device: "Chrome · Android",
    location: "Gujranwala, PK",
    result: "Success",
  },
  {
    id: "L-5511",
    time: "28 Oct 2026, 19:05",
    user: "Dr. Faisal Riaz",
    role: "Trainer",
    method: "Password",
    device: "Safari · iPad",
    location: "Madrid, ES",
    result: "Success",
  },
  {
    id: "L-5510",
    time: "28 Oct 2026, 17:30",
    user: "Imran Butt",
    role: "Accounts Officer",
    method: "Password + 2FA",
    device: "Chrome · Windows",
    location: "Gujranwala, PK",
    result: "Success",
  },
]
