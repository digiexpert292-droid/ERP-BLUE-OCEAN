import {
  batchById,
  batches,
  courseById,
  programmeOf,
  roomById,
  type Batch,
} from "@/lib/mock/academics"
import { feeSummaryFor, isoFromLabel } from "@/lib/mock/finance"
import {
  students,
  studentsInBatch,
  trainerById,
  type Student,
} from "@/lib/mock/people"
import { TODAY, addDays, weekdayIndex } from "@/lib/time"
import {
  finalScore,
  gradeFor,
  type CertificateTemplate,
  type ExternalBody,
  type ExternalStatus,
} from "@/lib/exam-rules"

// Exams, results and certificates sample data (plan modules 9 & 10).

export * from "@/lib/exam-rules"

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
}

// ---------- Grade rules ----------

// ---------- Exam schedule ----------

export type ExamType = "Written" | "Practical" | "Viva" | "Presentation"
export type ExamStatus =
  "Scheduled" | "Marking" | "Submitted" | "Approved" | "Cancelled"

export type Exam = {
  id: string
  batchId: string
  unit: string
  unitNo: number
  type: ExamType
  date: string
  start: string
  end: string
  roomId: string
  invigilators: string[]
  maxMarks: number
  weight: number
  status: ExamStatus
}

const slotFor: Record<Batch["mode"], [string, string]> = {
  "Full-time": ["10:00", "12:00"],
  "Part-time": ["18:00", "20:00"],
  Blended: ["15:00", "17:00"],
}
const examTypes: ExamType[] = [
  "Written",
  "Practical",
  "Written",
  "Presentation",
]
const supportStaff = ["Mehwish Akram", "Shabana Riaz", "Kamran Yousaf"]

/** Weekday on or after `date` (exams are not set on Sundays). */
const onWeekday = (date: string) =>
  weekdayIndex(date) === 6 ? addDays(date, 1) : date

/** Each unit runs ~7 weeks and ends with an exam; batches get a small offset so rooms do not clash. */
function makeExams(): Exam[] {
  const list: Exam[] = []
  batches
    .filter((b) => b.status !== "Upcoming")
    .forEach((b, bi) => {
      const course = courseById(b.courseId)
      const start = isoFromLabel(b.start)
      course.units.forEach((unit, k) => {
        const date = onWeekday(addDays(start, 49 * (k + 1) + (bi % 3)))
        if (date > addDays(TODAY, 60)) return
        const past = date < TODAY
        const [s, e] = slotFor[b.mode]
        const trainer = trainerById(b.trainerIds[0] ?? "")
        list.push({
          id: `EX-${b.id}-${k + 1}`,
          batchId: b.id,
          unit,
          unitNo: k + 1,
          type: examTypes[(k + bi) % examTypes.length]!,
          date,
          start: s,
          end: e,
          roomId: b.roomId,
          invigilators: [
            trainer?.name ?? "Dr. Saima Rauf",
            supportStaff[(bi + k) % supportStaff.length]!,
          ],
          maxMarks: 100,
          weight: 40,
          status: !past
            ? "Scheduled"
            : daysAgo(date) <= 25
              ? "Marking"
              : "Approved",
        })
      })
    })
  return list.sort((a, b) => a.date.localeCompare(b.date))
}

const daysAgo = (date: string) =>
  Math.round((Date.parse(TODAY) - Date.parse(date)) / 86_400_000)

export const exams: Exam[] = makeExams()
export const examById = (id: string) => exams.find((e) => e.id === id)
export const examLabel = (e: Exam) =>
  `${batchById(e.batchId).code} · Unit ${e.unitNo}: ${e.unit}`
export const examRoomName = (e: Exam) => roomById(e.roomId)?.name ?? e.roomId

/** Students who sit a batch's exams (not withdrawn, not waiting to start). */
export const candidatesFor = (batchId: string) =>
  studentsInBatch(batchId).filter(
    (s) => s.status !== "Withdrawn" && s.status !== "Enrolled",
  )

export type ExamMark = {
  studentId: string
  marks: number | null
  absent: boolean
}

/** Marks for an exam; "Marking" exams are partly entered. */
export function marksFor(e: Exam): ExamMark[] {
  return candidatesFor(e.batchId).map((s, i) => {
    const h = hash(e.id + s.id)
    const absent = h % 23 === 0
    const entered =
      e.status !== "Scheduled" && (e.status !== "Marking" || i % 3 !== 2)
    return {
      studentId: s.id,
      absent: entered && absent,
      marks: entered && !absent ? 35 + (h % 63) : null,
    }
  })
}

// ---------- Result sheets ----------

export type ResultStatus =
  "Draft" | "Pending approval" | "Returned" | "Approved" | "Published"

export type ResultRow = {
  studentId: string
  coursework: number
  exam: number | null
  final: number
  grade: string
  passing: boolean
}

export type ResultSheet = {
  id: string
  examId: string
  batchId: string
  unit: string
  unitNo: number
  status: ResultStatus
  submittedBy: string
  updated: string
  approvedBy?: string
  publishedOn?: string
  returnNote?: string
}

function makeSheets(): ResultSheet[] {
  const done = exams.filter((e) => e.status !== "Scheduled")
  const marked = done.filter((e) => e.status !== "Marking")
  // The newest marked unit of each batch is still going through approval.
  const inReview = [...new Set(marked.map((e) => e.batchId))].map(
    (b) => marked.filter((e) => e.batchId === b).at(-1)!.id,
  )
  const review = ["Pending approval", "Approved", "Returned"] as const
  return done.map((e) => {
    const k = inReview.indexOf(e.id)
    const status: ResultStatus =
      e.status === "Marking"
        ? "Draft"
        : k >= 0
          ? review[k % review.length]!
          : "Published"
    return {
      id: `RS-${e.batchId}-${e.unitNo}`,
      examId: e.id,
      batchId: e.batchId,
      unit: e.unit,
      unitNo: e.unitNo,
      status,
      submittedBy: e.invigilators[0]!,
      updated: addDays(e.date, status === "Draft" ? 2 : 9),
      approvedBy:
        status === "Approved" || status === "Published"
          ? "Dr. Saima Rauf"
          : undefined,
      publishedOn: status === "Published" ? addDays(e.date, 14) : undefined,
      returnNote:
        status === "Returned"
          ? "Two coursework marks look swapped — please recheck rows 3 and 4."
          : undefined,
    }
  })
}

export const resultSheets: ResultSheet[] = makeSheets()
export const sheetById = (id: string) => resultSheets.find((s) => s.id === id)

export function sheetRows(sheet: ResultSheet): ResultRow[] {
  const exam = examById(sheet.examId)!
  return marksFor(exam).map((m) => {
    const coursework = 45 + (hash(sheet.id + m.studentId) % 50)
    const final = finalScore(coursework, m.marks, exam.weight)
    const g = gradeFor(final)
    return {
      studentId: m.studentId,
      coursework,
      exam: m.marks,
      final,
      grade: g.grade,
      passing: g.passing,
    }
  })
}

// ---------- Student results (profile, portal, transcript) ----------

export type UnitResult = {
  unit: string
  unitNo: number
  credits: number
  assessment: string
  coursework: number | null
  exam: number | null
  score: number
  grade: string
  passing: boolean
  status: ResultStatus
  published: boolean
}

export const unitCredits = (courseId: string) => {
  const c = courseById(courseId)
  return Math.round(c.credits / c.units.length)
}

/** Every unit result a student has, in unit order. Completed students carry all units. */
export function resultsFor(s: Student): UnitResult[] {
  const batch = batchById(s.batchId)
  const course = courseById(batch.courseId)
  const credits = unitCredits(course.id)
  if (s.status === "Completed") {
    return course.units.map((unit, k) => {
      const score = 55 + (hash(s.id + unit) % 40)
      const g = gradeFor(score)
      return {
        unit,
        unitNo: k + 1,
        credits,
        assessment: "Coursework + exam",
        coursework: null,
        exam: null,
        score,
        grade: g.grade,
        passing: true,
        status: "Published",
        published: true,
      }
    })
  }
  if (s.status === "Enrolled" || s.status === "Withdrawn") return []
  return resultSheets
    .filter((r) => r.batchId === batch.id)
    .sort((a, b) => a.unitNo - b.unitNo)
    .flatMap((sheet) => {
      const row = sheetRows(sheet).find((r) => r.studentId === s.id)
      if (!row) return []
      const exam = examById(sheet.examId)!
      return [
        {
          unit: sheet.unit,
          unitNo: sheet.unitNo,
          credits,
          assessment: `Coursework + ${exam.type.toLowerCase()} exam`,
          coursework: row.coursework,
          exam: row.exam,
          score: row.final,
          grade: row.grade,
          passing: row.passing,
          status: sheet.status,
          published: sheet.status === "Published",
        },
      ]
    })
}

/** Weighted average of published unit scores. */
export function averageScore(results: UnitResult[]) {
  const pub = results.filter((r) => r.published)
  const credits = pub.reduce((n, r) => n + r.credits, 0)
  return credits
    ? Math.round(pub.reduce((n, r) => n + r.score * r.credits, 0) / credits)
    : null
}

/** Overall award once every unit is passed: the band of the credit-weighted average. */
export function overallAward(s: Student) {
  const course = courseById(batchById(s.batchId).courseId)
  const results = resultsFor(s).filter((r) => r.published)
  const passed = results.filter((r) => r.passing)
  const complete = passed.length === course.units.length
  const avg = averageScore(results)
  return {
    complete,
    passedUnits: passed.length,
    totalUnits: course.units.length,
    creditsEarned: passed.reduce((n, r) => n + r.credits, 0),
    totalCredits: course.credits,
    average: avg,
    award: complete && avg !== null ? gradeFor(avg).grade : null,
  }
}

// ---------- External exams ----------

export type ExternalExam = {
  id: string
  studentId?: string
  candidate: string
  body: ExternalBody
  exam: string
  testDate?: string
  centre: string
  bookingRef?: string
  fee: number
  currency: "PKR" | "SAR" | "EUR"
  status: ExternalStatus
  result?: string
}

function makeExternal(): ExternalExam[] {
  const pick = (i: number) => students[i]!
  const rows: Omit<ExternalExam, "id">[] = [
    {
      studentId: pick(0).id,
      candidate: pick(0).name,
      body: "IELTS",
      exam: "IELTS Academic",
      testDate: "2026-09-12",
      centre: "British Council, Lahore",
      bookingRef: "BC-LHR-88213",
      fee: 74500,
      currency: "PKR",
      status: "Result received",
      result: "Band 7.0",
    },
    {
      studentId: pick(3).id,
      candidate: pick(3).name,
      body: "IELTS",
      exam: "IELTS UKVI",
      testDate: "2026-10-17",
      centre: "IDP, Lahore",
      bookingRef: "IDP-55102",
      fee: 76500,
      currency: "PKR",
      status: "Sat",
    },
    {
      studentId: pick(6).id,
      candidate: pick(6).name,
      body: "IELTS",
      exam: "IELTS Academic",
      testDate: "2026-11-21",
      centre: "British Council, Lahore",
      bookingRef: "BC-LHR-90311",
      fee: 74500,
      currency: "PKR",
      status: "Booked",
    },
    {
      studentId: pick(11).id,
      candidate: pick(11).name,
      body: "IELTS",
      exam: "IELTS Academic",
      centre: "British Council, Lahore",
      fee: 74500,
      currency: "PKR",
      status: "Registered",
    },
    {
      studentId: pick(8).id,
      candidate: pick(8).name,
      body: "Cambridge",
      exam: "B2 First (FCE)",
      testDate: "2026-06-20",
      centre: "Beaconhouse, Gujranwala",
      bookingRef: "CAM-7741",
      fee: 42000,
      currency: "PKR",
      status: "Result received",
      result: "Grade B (Pass)",
    },
    {
      studentId: pick(15).id,
      candidate: pick(15).name,
      body: "Cambridge",
      exam: "Linguaskill Business",
      testDate: "2026-11-07",
      centre: "Online (home)",
      fee: 31000,
      currency: "PKR",
      status: "Booked",
      bookingRef: "LS-20931",
    },
    {
      candidate: "Areeba Naveed",
      body: "Goethe",
      exam: "Goethe-Zertifikat B1",
      testDate: "2026-07-18",
      centre: "Goethe-Institut, Karachi",
      bookingRef: "GI-KHI-2207",
      fee: 39000,
      currency: "PKR",
      status: "Result received",
      result: "Passed (82/100)",
    },
    {
      candidate: "Umar Saleem",
      body: "Goethe",
      exam: "Goethe-Zertifikat A2",
      testDate: "2026-12-05",
      centre: "Goethe-Institut, Karachi",
      fee: 33000,
      currency: "PKR",
      status: "Registered",
    },
    {
      studentId: pick(2).id,
      candidate: pick(2).name,
      body: "Goethe",
      exam: "Goethe-Zertifikat B2",
      testDate: "2026-09-26",
      centre: "Goethe-Institut, Karachi",
      bookingRef: "GI-KHI-2311",
      fee: 52000,
      currency: "PKR",
      status: "Result received",
      result: "Not passed (Schreiben 52/100)",
    },
    {
      studentId: pick(26).id,
      candidate: pick(26).name,
      body: "PMI",
      exam: "PMP",
      testDate: "2026-11-14",
      centre: "Pearson VUE, Riyadh",
      bookingRef: "PV-RUH-44812",
      fee: 2150,
      currency: "SAR",
      status: "Booked",
    },
    {
      studentId: pick(8).id,
      candidate: pick(8).name,
      body: "PMI",
      exam: "CAPM",
      testDate: "2026-08-29",
      centre: "Pearson VUE, Riyadh",
      bookingRef: "PV-RUH-40120",
      fee: 1130,
      currency: "SAR",
      status: "Result received",
      result: "Passed (Above target)",
    },
    {
      candidate: "Hassan Javed",
      body: "IELTS",
      exam: "IELTS General Training",
      testDate: "2026-10-03",
      centre: "IDP, Lahore",
      fee: 74500,
      currency: "PKR",
      status: "Cancelled",
    },
  ]
  return rows.map((r, i) => ({ ...r, id: `EXT-${String(201 + i)}` }))
}

export const externalExams: ExternalExam[] = makeExternal()

// ---------- Certificate templates ----------

export const certificateTemplates: CertificateTemplate[] = [
  {
    id: "tpl-award",
    name: "Qualification award",
    heading: "Certificate of Achievement",
    body: "This is to certify that {{student_name}} ({{student_id}}) has successfully completed the {{course}}, earning {{credits}} credits with an overall grade of {{award}}.",
    accent: "navy",
    signatories: [
      { name: "Ayesha Khan", role: "Director" },
      { name: "Dr. Saima Rauf", role: "Head of Academics" },
    ],
    showQr: true,
    needResults: true,
    needAttendance: true,
    needFees: true,
    active: true,
  },
  {
    id: "tpl-attendance",
    name: "Certificate of attendance",
    heading: "Certificate of Attendance",
    body: "Awarded to {{student_name}} for regular attendance and participation in {{course}} ({{batch}}).",
    accent: "ocean",
    signatories: [{ name: "Dr. Saima Rauf", role: "Head of Academics" }],
    showQr: true,
    needResults: false,
    needAttendance: true,
    needFees: false,
    active: true,
  },
  {
    id: "tpl-workshop",
    name: "Workshop participation",
    heading: "Certificate of Participation",
    body: "Presented to {{student_name}} for taking part in the Blue Ocean professional skills workshop.",
    accent: "gold",
    signatories: [{ name: "Ayesha Khan", role: "Director" }],
    showQr: false,
    needResults: false,
    needAttendance: false,
    needFees: false,
    active: false,
  },
]
export const templateById = (id: string) =>
  certificateTemplates.find((t) => t.id === id)

// ---------- Eligibility ----------

export const ATTENDANCE_MIN = 75

export type Check = { ok: boolean; detail: string }

export function eligibility(s: Student, t: CertificateTemplate) {
  const award = overallAward(s)
  const fee = feeSummaryFor(s)
  const results: Check = {
    ok: award.complete,
    detail: award.complete
      ? `All ${award.totalUnits} units passed`
      : `${award.passedUnits} of ${award.totalUnits} units passed & published`,
  }
  const attendance: Check = {
    ok: s.attendance >= ATTENDANCE_MIN,
    detail: s.attendance
      ? `${s.attendance}% (min ${ATTENDANCE_MIN}%)`
      : "No classes yet",
  }
  const fees: Check = {
    ok: fee.balance === 0,
    detail:
      fee.balance === 0
        ? "Cleared"
        : `${fee.currency} ${fee.balance.toLocaleString("en-US")} due`,
  }
  const eligible =
    (!t.needResults || results.ok) &&
    (!t.needAttendance || attendance.ok) &&
    (!t.needFees || fees.ok)
  return { results, attendance, fees, eligible, award }
}

// ---------- Certificate register ----------

export type CertificateStatus = "Valid" | "Cancelled" | "Replaced"

export type Certificate = {
  number: string
  templateId: string
  studentId: string
  studentName: string
  fatherName?: string
  course: string
  programme: string
  batch: string
  award?: string
  credits?: number
  issued: string
  issuedBy: string
  status: CertificateStatus
  cancelReason?: string
  replacedBy?: string
  replaces?: string
}

function makeCertificates(): Certificate[] {
  const alumni: [string, string, string, string, string, string][] = [
    [
      "BO-2290",
      "Maryam Iqbal",
      "Muhammad Iqbal",
      "hnc-l4-business",
      "HNC Business B0",
      "Distinction",
    ],
    [
      "BO-2291",
      "Abdullah Khan",
      "Riaz Khan",
      "hnc-l4-business",
      "HNC Business B0",
      "Merit",
    ],
    [
      "BO-2295",
      "Sidra Batool",
      "Ghulam Abbas",
      "hnc-l4-computing",
      "HNC Computing C0",
      "Merit",
    ],
    [
      "BO-2302",
      "Shahzaib Akhtar",
      "Akhtar Hussain",
      "hnc-l4-computing",
      "HNC Computing C0",
      "Pass",
    ],
    [
      "BO-2310",
      "Noor Fatima",
      "Tariq Mehmood",
      "btec-l3-health",
      "BTEC Health H0",
      "Distinction",
    ],
    [
      "BO-2318",
      "Waleed Ahmad",
      "Naveed Ahmad",
      "btec-l3-travel",
      "BTEC Travel T0",
      "Merit",
    ],
    [
      "BO-2324",
      "Laiba Shahid",
      "Shahid Mahmood",
      "l7-dip-business",
      "L7 Strategic M0",
      "Merit",
    ],
    [
      "BO-2327",
      "Rehan Aslam",
      "Aslam Pervaiz",
      "hnd-l5-business",
      "HND Business B1",
      "Pass",
    ],
  ]
  const rows: Certificate[] = alumni.map(
    ([id, name, father, courseId, batch, award], i) => {
      const course = courseById(courseId)
      return {
        number: `BOIQ-2025-${String(311 + i * 7).padStart(5, "0")}`,
        templateId: "tpl-award",
        studentId: id,
        studentName: name,
        fatherName: father,
        course: course.name,
        programme: programmeOf(courseId).name,
        batch,
        award,
        credits: course.credits,
        issued: i < 4 ? "2025-12-18" : i < 6 ? "2026-01-22" : "2026-03-05",
        issuedBy: "Dr. Saima Rauf",
        status: "Valid",
      }
    },
  )
  // A misspelt name was cancelled and re-issued.
  rows[3] = {
    ...rows[3]!,
    status: "Replaced",
    replacedBy: "BOIQ-2026-00012",
    cancelReason: "Father's name misspelt (Akhter → Akhtar)",
  }
  rows.push({
    ...rows[3]!,
    number: "BOIQ-2026-00012",
    issued: "2026-01-09",
    status: "Valid",
    replacedBy: undefined,
    cancelReason: undefined,
    replaces: rows[3]!.number,
  })
  rows[7] = {
    ...rows[7]!,
    status: "Cancelled",
    cancelReason: "Issued before the final unit result was approved",
  }
  // Attendance certificates for the running L7 batch.
  candidatesFor("l7-mgt-m1")
    .filter((s) => s.attendance >= ATTENDANCE_MIN)
    .slice(0, 2)
    .forEach((s, i) => {
      const batch = batchById(s.batchId)
      rows.push({
        number: `BOIQ-2026-${String(38 + i).padStart(5, "0")}`,
        templateId: "tpl-attendance",
        studentId: s.id,
        studentName: s.name,
        fatherName: s.fatherName,
        course: courseById(batch.courseId).name,
        programme: programmeOf(batch.courseId).name,
        batch: batch.code,
        issued: addDays(TODAY, -6),
        issuedBy: "Dr. Saima Rauf",
        status: "Valid",
      })
    })
  // Graduates in the current student list (completed status).
  students
    .filter(
      (s) =>
        s.status === "Completed" &&
        eligibility(s, certificateTemplates[0]!).eligible,
    )
    .forEach((s, i) => {
      const batch = batchById(s.batchId)
      const award = overallAward(s)
      rows.push({
        number: `BOIQ-2026-${String(41 + i).padStart(5, "0")}`,
        templateId: "tpl-award",
        studentId: s.id,
        studentName: s.name,
        fatherName: s.fatherName,
        course: courseById(batch.courseId).name,
        programme: programmeOf(batch.courseId).name,
        batch: batch.code,
        award: award.award ?? undefined,
        credits: award.totalCredits,
        issued: addDays(TODAY, -3),
        issuedBy: "Dr. Saima Rauf",
        status: "Valid",
      })
    })
  return rows.sort((a, b) => b.issued.localeCompare(a.issued))
}

export const certificates: Certificate[] = makeCertificates()
export const certificateByNumber = (n: string) =>
  certificates.find((c) => c.number.toLowerCase() === n.toLowerCase())
export const certificatesFor = (studentId: string) =>
  certificates.filter((c) => c.studentId === studentId)
/** Next number in this year's sequence (the yearly counter in the backend). */
export function nextCertificateNumber(offset = 0) {
  const last = Math.max(
    ...certificates
      .filter((c) => c.number.startsWith("BOIQ-2026-"))
      .map((c) => Number(c.number.slice(10))),
  )
  return `BOIQ-2026-${String(last + 1 + offset).padStart(5, "0")}`
}
