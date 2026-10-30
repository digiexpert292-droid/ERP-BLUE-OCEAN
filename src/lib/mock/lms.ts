import { batchById, batches, courseById, courses } from "@/lib/mock/academics"
import { studentsInBatch } from "@/lib/mock/people"
import { TODAY, addDays } from "@/lib/time"

// LMS sample data (plan modules 7 & 8): lessons, resources, assignments,
// submissions, question bank, quizzes and attempts, unit marks.

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
}

// ---------- Lessons & resources ----------

export type LessonType = "Video" | "Reading" | "File" | "Link"

export type Lesson = {
  id: string
  courseId: string
  module: string
  title: string
  type: LessonType
  /** Minutes for video/reading, file size for files. */
  length: string
  published: boolean
  /** Share of enrolled students who completed it (mock). */
  completion: number
  body?: string
  url?: string
}

const lessonTemplates: [string, LessonType, string][] = [
  ["Introduction and key ideas", "Video", "18 min"],
  ["Reading: core concepts", "Reading", "12 min"],
  ["Slides and worked examples", "File", "2.4 MB"],
  ["Further reading", "Link", "external"],
]

export const lessons: Lesson[] = courses.flatMap((c) =>
  c.units.flatMap((unit, u) =>
    lessonTemplates.slice(0, u < 2 ? 4 : 3).map(([t, type, length], i) => {
      const id = `${c.id}-u${u + 1}-l${i + 1}`
      return {
        id,
        courseId: c.id,
        module: unit,
        title: i === 0 ? `${unit}: introduction` : t,
        type,
        length,
        published: !(u >= 4 && i === 2),
        completion: Math.max(0, 95 - u * 14 - i * 6 - (hash(id) % 9)),
        body:
          type === "Reading"
            ? `This reading introduces the main ideas of “${unit}”. Work through each section, note down two questions for class, and try the short self-check at the end.`
            : undefined,
        url:
          type === "Video"
            ? `https://video.example/${id}`
            : type === "Link"
              ? "https://qualifications.pearson.com"
              : undefined,
      }
    }),
  ),
)

export const lessonsForCourse = (courseId: string) =>
  lessons.filter((l) => l.courseId === courseId)

export type Resource = {
  id: string
  courseId: string
  title: string
  kind: "Slides" | "Past paper" | "Handbook" | "Template"
  size: string
  updated: string
}

export const resources: Resource[] = courses.flatMap((c) => [
  {
    id: `${c.id}-r1`,
    courseId: c.id,
    title: `${c.name} – learner handbook`,
    kind: "Handbook" as const,
    size: "1.8 MB",
    updated: "2026-09-15",
  },
  {
    id: `${c.id}-r2`,
    courseId: c.id,
    title: `${c.units[0]} – slides`,
    kind: "Slides" as const,
    size: "4.2 MB",
    updated: "2026-10-02",
  },
  {
    id: `${c.id}-r3`,
    courseId: c.id,
    title: "Past assessment brief (2025)",
    kind: "Past paper" as const,
    size: "640 KB",
    updated: "2026-08-30",
  },
  {
    id: `${c.id}-r4`,
    courseId: c.id,
    title: "Assignment cover sheet",
    kind: "Template" as const,
    size: "85 KB",
    updated: "2026-09-01",
  },
])

// ---------- Assignments & submissions ----------

export type Assignment = {
  id: string
  batchId: string
  unit: string
  title: string
  instructions: string
  due: string
  maxMarks: number
  status: "Draft" | "Published" | "Closed"
}

const assignmentSeed: [string, number, string, number][] = [
  // batchId, unit index, title, days from today
  ["hnc-com-c1", 3, "Database Design", 2],
  ["hnc-com-c1", 1, "Networking Basics Report", -12],
  ["hnc-com-c2", 0, "Programming Portfolio", 6],
  ["hnd-com-d1", 4, "Security Risk Assessment", -3],
  ["hnd-bus-b2", 1, "Marketing Plan", 7],
  ["hnd-bus-b2", 0, "Business Environment Case Study", -9],
  ["btec-hea-h1", 2, "Body Systems Poster", 4],
  ["l7-mgt-m1", 0, "Strategic Analysis of a Firm", 14],
]

export const assignments: Assignment[] = assignmentSeed.map(
  ([batchId, u, title, days], i) => {
    const unit = courseById(batchById(batchId).courseId).units[u]!
    const due = addDays(TODAY, days)
    return {
      id: `asg-${i + 1}`,
      batchId,
      unit,
      title,
      instructions: `Write a report for “${unit}”. Use the brief in the resource library, cite at least three sources, and submit one PDF of 1,500–2,000 words.`,
      due,
      maxMarks: 100,
      status: i === 7 ? "Draft" : due < TODAY ? "Closed" : "Published",
    }
  },
)

export type SubmissionStatus = "Not submitted" | "Submitted" | "Late" | "Marked"

export type Submission = {
  assignmentId: string
  studentId: string
  name: string
  status: SubmissionStatus
  submittedOn?: string
  file?: string
  marks?: number
  feedback?: string
}

export function submissionsFor(a: Assignment): Submission[] {
  return studentsInBatch(a.batchId)
    .filter((s) => s.status !== "Withdrawn")
    .map((s) => {
      const roll = hash(a.id + s.id) % 100
      const base = { assignmentId: a.id, studentId: s.id, name: s.name }
      if (a.status === "Draft" || roll > 85 || s.status === "Enrolled")
        return { ...base, status: "Not submitted" as const }
      const open = a.due >= TODAY
      // Open assignments: about half submitted so far, never late yet.
      if (open && roll > 45)
        return { ...base, status: "Not submitted" as const }
      const late = !open && roll > 72
      const submittedOn = open
        ? addDays(TODAY, -(roll % 4))
        : addDays(a.due, late ? 1 : -1 - (roll % 4))
      const file = `${s.id}-${a.title.replace(/\s+/g, "-").toLowerCase()}.pdf`
      if (a.status === "Closed" && roll % 3 !== 0) {
        const marks = 45 + (roll % 50)
        return {
          ...base,
          status: "Marked" as const,
          submittedOn,
          file,
          marks,
          feedback:
            marks >= 65
              ? "Clear structure and good use of sources."
              : "Expand the analysis and reference properly.",
        }
      }
      if (submittedOn > TODAY)
        return { ...base, status: "Not submitted" as const }
      return {
        ...base,
        status: late ? ("Late" as const) : ("Submitted" as const),
        submittedOn,
        file,
      }
    })
}

export const assignmentById = (id: string) =>
  assignments.find((a) => a.id === id)

// ---------- Question bank & quizzes ----------

export type QuestionType = "Multiple choice" | "True / false" | "Short answer"

export type Question = {
  id: string
  courseId: string
  unit: string
  type: QuestionType
  text: string
  options?: string[]
  /** Index of the right option (MCQ / true-false); short answers are marked by the trainer. */
  answer?: number
  marks: number
  difficulty: "Easy" | "Medium" | "Hard"
}

const com = "hnc-l4-computing"
const bus = "hnd-l5-business"

export const questions: Question[] = [
  {
    id: "q1",
    courseId: com,
    unit: "Networking",
    type: "Multiple choice",
    text: "Which device forwards packets between different networks?",
    options: ["Switch", "Router", "Hub", "Repeater"],
    answer: 1,
    marks: 2,
    difficulty: "Easy",
  },
  {
    id: "q2",
    courseId: com,
    unit: "Networking",
    type: "Multiple choice",
    text: "What does DNS translate?",
    options: [
      "IP addresses to MAC addresses",
      "Domain names to IP addresses",
      "Ports to services",
      "URLs to file paths",
    ],
    answer: 1,
    marks: 2,
    difficulty: "Easy",
  },
  {
    id: "q3",
    courseId: com,
    unit: "Networking",
    type: "True / false",
    text: "TCP guarantees delivery order of packets.",
    options: ["True", "False"],
    answer: 0,
    marks: 1,
    difficulty: "Easy",
  },
  {
    id: "q4",
    courseId: com,
    unit: "Networking",
    type: "Multiple choice",
    text: "Which layer of the OSI model handles routing?",
    options: ["Data link", "Transport", "Network", "Session"],
    answer: 2,
    marks: 2,
    difficulty: "Medium",
  },
  {
    id: "q5",
    courseId: com,
    unit: "Networking",
    type: "Short answer",
    text: "Explain one difference between a LAN and a WAN.",
    marks: 4,
    difficulty: "Medium",
  },
  {
    id: "q6",
    courseId: com,
    unit: "Database Design & Development",
    type: "Multiple choice",
    text: "Which normal form removes partial dependencies?",
    options: ["1NF", "2NF", "3NF", "BCNF"],
    answer: 1,
    marks: 2,
    difficulty: "Medium",
  },
  {
    id: "q7",
    courseId: com,
    unit: "Database Design & Development",
    type: "True / false",
    text: "A primary key can contain NULL values.",
    options: ["True", "False"],
    answer: 1,
    marks: 1,
    difficulty: "Easy",
  },
  {
    id: "q8",
    courseId: com,
    unit: "Database Design & Development",
    type: "Short answer",
    text: "What is a foreign key? Give an example.",
    marks: 4,
    difficulty: "Medium",
  },
  {
    id: "q9",
    courseId: com,
    unit: "Programming",
    type: "Multiple choice",
    text: "Which structure repeats code while a condition is true?",
    options: ["if", "while", "switch", "return"],
    answer: 1,
    marks: 2,
    difficulty: "Easy",
  },
  {
    id: "q10",
    courseId: bus,
    unit: "Business & the Business Environment",
    type: "Multiple choice",
    text: "PESTLE analysis looks at which environment?",
    options: ["Internal", "Micro", "Macro", "Competitive"],
    answer: 2,
    marks: 2,
    difficulty: "Easy",
  },
  {
    id: "q11",
    courseId: bus,
    unit: "Business & the Business Environment",
    type: "True / false",
    text: "A sole trader has limited liability.",
    options: ["True", "False"],
    answer: 1,
    marks: 1,
    difficulty: "Easy",
  },
  {
    id: "q12",
    courseId: bus,
    unit: "Marketing Essentials",
    type: "Short answer",
    text: "Name the 4 Ps of the marketing mix and explain one.",
    marks: 4,
    difficulty: "Medium",
  },
  {
    id: "q13",
    courseId: bus,
    unit: "Marketing Essentials",
    type: "Multiple choice",
    text: "Which is a primary research method?",
    options: [
      "Government statistics",
      "Survey",
      "Trade journal",
      "Competitor website",
    ],
    answer: 1,
    marks: 2,
    difficulty: "Easy",
  },
]

export type QuizStatus = "Draft" | "Pending approval" | "Published" | "Closed"

export type Quiz = {
  id: string
  batchId: string
  title: string
  questionIds: string[]
  timeLimit: number
  attempts: number
  opens: string
  closes: string
  shuffle: boolean
  showResults: "Immediately" | "After trainer publishes"
  status: QuizStatus
  createdBy: string
}

export const quizzes: Quiz[] = [
  {
    id: "quiz-1",
    batchId: "hnc-com-c1",
    title: "Networking Basics",
    questionIds: ["q1", "q2", "q3", "q4", "q5"],
    timeLimit: 15,
    attempts: 1,
    opens: addDays(TODAY, -1),
    closes: addDays(TODAY, 2),
    shuffle: true,
    showResults: "Immediately",
    status: "Published",
    createdBy: "Usman Tariq",
  },
  {
    id: "quiz-2",
    batchId: "hnc-com-c1",
    title: "Databases: keys and normal forms",
    questionIds: ["q6", "q7", "q8"],
    timeLimit: 10,
    attempts: 2,
    opens: addDays(TODAY, 5),
    closes: addDays(TODAY, 8),
    shuffle: false,
    showResults: "After trainer publishes",
    status: "Pending approval",
    createdBy: "Usman Tariq",
  },
  {
    id: "quiz-3",
    batchId: "hnc-com-c2",
    title: "Programming warm-up",
    questionIds: ["q9", "q3"],
    timeLimit: 5,
    attempts: 3,
    opens: addDays(TODAY, -14),
    closes: addDays(TODAY, -10),
    shuffle: true,
    showResults: "Immediately",
    status: "Closed",
    createdBy: "Usman Tariq",
  },
  {
    id: "quiz-4",
    batchId: "hnd-bus-b2",
    title: "Business Environment",
    questionIds: ["q10", "q11", "q12", "q13"],
    timeLimit: 12,
    attempts: 1,
    opens: addDays(TODAY, -1),
    closes: addDays(TODAY, 2),
    shuffle: false,
    showResults: "After trainer publishes",
    status: "Published",
    createdBy: "Sana Malik",
  },
  {
    id: "quiz-5",
    batchId: "hnd-bus-b2",
    title: "Marketing mix check",
    questionIds: ["q12", "q13"],
    timeLimit: 8,
    attempts: 1,
    opens: addDays(TODAY, 6),
    closes: addDays(TODAY, 9),
    shuffle: false,
    showResults: "Immediately",
    status: "Pending approval",
    createdBy: "Sana Malik",
  },
  {
    id: "quiz-6",
    batchId: "hnd-com-d1",
    title: "Security threats",
    questionIds: ["q4", "q5"],
    timeLimit: 10,
    attempts: 1,
    opens: addDays(TODAY, 10),
    closes: addDays(TODAY, 12),
    shuffle: true,
    showResults: "Immediately",
    status: "Draft",
    createdBy: "Usman Tariq",
  },
]

export const quizById = (id: string) => quizzes.find((q) => q.id === id)
export const quizQuestions = (q: Quiz) =>
  q.questionIds.map((id) => questions.find((x) => x.id === id)!)
export const quizTotal = (q: Quiz) =>
  quizQuestions(q).reduce((n, x) => n + x.marks, 0)

export type QuizAttempt = {
  quizId: string
  studentId: string
  name: string
  score?: number
  pendingShort: boolean
  submittedOn?: string
}

export function attemptsFor(q: Quiz): QuizAttempt[] {
  if (q.status === "Draft" || q.status === "Pending approval") return []
  const total = quizTotal(q)
  return studentsInBatch(q.batchId)
    .filter((s) => s.status !== "Withdrawn" && s.status !== "Enrolled")
    .map((s) => {
      const roll = hash(q.id + s.id) % 100
      if (roll > 80)
        return {
          quizId: q.id,
          studentId: s.id,
          name: s.name,
          pendingShort: false,
        }
      const hasShort = quizQuestions(q).some((x) => x.type === "Short answer")
      return {
        quizId: q.id,
        studentId: s.id,
        name: s.name,
        score: Math.round(total * (0.45 + (roll % 50) / 100)),
        pendingShort: hasShort && q.status === "Published",
        submittedOn: q.status === "Closed" ? q.closes : TODAY,
      }
    })
}

// ---------- Unit marks (sent to the coordinator for approval) ----------

export type MarksStatus =
  "Draft" | "Sent for approval" | "Approved" | "Returned"

export type UnitMarks = {
  id: string
  batchId: string
  unit: string
  status: MarksStatus
  enteredBy: string
  updated: string
}

export const unitMarks: UnitMarks[] = [
  {
    id: "mk-1",
    batchId: "hnc-com-c1",
    unit: "Programming",
    status: "Approved",
    enteredBy: "Usman Tariq",
    updated: addDays(TODAY, -20),
  },
  {
    id: "mk-2",
    batchId: "hnc-com-c1",
    unit: "Networking",
    status: "Sent for approval",
    enteredBy: "Usman Tariq",
    updated: addDays(TODAY, -2),
  },
  {
    id: "mk-3",
    batchId: "hnc-com-c1",
    unit: "Professional Practice",
    status: "Draft",
    enteredBy: "Usman Tariq",
    updated: addDays(TODAY, -1),
  },
  {
    id: "mk-4",
    batchId: "hnd-com-d1",
    unit: "Security",
    status: "Returned",
    enteredBy: "Usman Tariq",
    updated: addDays(TODAY, -4),
  },
  {
    id: "mk-5",
    batchId: "hnd-bus-b2",
    unit: "Business & the Business Environment",
    status: "Sent for approval",
    enteredBy: "Sana Malik",
    updated: addDays(TODAY, -1),
  },
]

export const gradeFor = (score: number) =>
  score >= 80
    ? "Distinction"
    : score >= 65
      ? "Merit"
      : score >= 50
        ? "Pass"
        : "Refer"

/** Starting marks for a unit: approved/sent units are filled in, drafts partly. */
export function marksRows(m: UnitMarks) {
  return studentsInBatch(m.batchId)
    .filter((s) => s.status !== "Withdrawn" && s.status !== "Enrolled")
    .map((s, i) => {
      const roll = hash(m.id + s.id) % 100
      const filled = m.status !== "Draft" || i % 2 === 0
      return {
        studentId: s.id,
        name: s.name,
        score: filled ? 42 + (roll % 55) : null,
        feedback: filled ? "" : "",
      }
    })
}

export const batchesWithContent = batches.filter(
  (b) => b.status !== "Completed",
)
