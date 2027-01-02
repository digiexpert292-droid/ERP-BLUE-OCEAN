import { gradeFor as bandFor, gradeRules } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"

// LMS domain types and rules: lessons with release rules and prerequisites,
// progress, answer marking for every question type, quiz scoring, question
// pools, late penalties, rubrics and the weighted gradebook. Data-free: safe in
// client components. The mock data module re-exports everything here.

// ---------- Lessons ----------

export type LessonType =
  | "Video"
  | "Reading"
  | "File"
  | "Link"
  | "Audio"
  | "Embed"
  | "Package"
  | "Live"
  | "Assignment"
  | "Quiz"

export const lessonTypes: LessonType[] = [
  "Video",
  "Reading",
  "File",
  "Link",
  "Audio",
  "Embed",
  "Package",
  "Live",
  "Quiz",
  "Assignment",
]

export const completionRules: CompletionRule[] = [
  "Viewed",
  "Time spent",
  "Quiz passed",
]

export type Release =
  | { kind: "Immediately" }
  | { kind: "On date"; date: string }
  | { kind: "After previous" }

/** When a lesson counts as done for the learner. */
export type CompletionRule = "Viewed" | "Time spent" | "Quiz passed"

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
  /** Stored file of a File lesson (read through /api/files/<key>). */
  fileKey?: string
  release?: Release
  prerequisiteIds?: string[]
  /** Estimated minutes to finish. */
  minutes?: number
  completeWhen?: CompletionRule
  /** "Quiz passed": passing any one of these finishes the lesson. */
  quizIds?: string[]
  packageKind?: "SCORM" | "xAPI" | "H5P"
}

/** Whether a learner can open a lesson yet, and why not. */
export function lessonLock(
  lesson: Lesson,
  ordered: Lesson[],
  done: Set<string>,
  today: string,
): { locked: boolean; reason?: string } {
  const titleOf = (id: string) =>
    ordered.find((l) => l.id === id)?.title ?? "an earlier lesson"
  const release = lesson.release
  if (release?.kind === "On date" && release.date > today)
    return {
      locked: true,
      reason: `Opens on ${formatDate(release.date, { day: "numeric", month: "short" })}`,
    }
  if (release?.kind === "After previous") {
    const i = ordered.findIndex((l) => l.id === lesson.id)
    const previous = i > 0 ? ordered[i - 1] : undefined
    if (previous && !done.has(previous.id))
      return { locked: true, reason: `Finish “${previous.title}” first` }
  }
  const missing = (lesson.prerequisiteIds ?? []).find((id) => !done.has(id))
  if (missing)
    return { locked: true, reason: `Finish “${titleOf(missing)}” first` }
  return { locked: false }
}

/**
 * Whether giving `lessonId` these prerequisites would make a loop (a lesson
 * that, step by step, ends up needing itself). `edges` are the course's
 * other prerequisite links, lesson → lessons it needs.
 */
export function prerequisiteLoop(
  lessonId: string,
  prerequisiteIds: string[],
  edges: Map<string, string[]>,
): boolean {
  const needs = new Map(edges)
  needs.set(lessonId, prerequisiteIds)
  const seen = new Set<string>()
  const stack = [...prerequisiteIds]
  while (stack.length) {
    const id = stack.pop()!
    if (id === lessonId) return true
    if (seen.has(id)) continue
    seen.add(id)
    stack.push(...(needs.get(id) ?? []))
  }
  return false
}

/** Kinds of file in a course's resource library. */
export const materialKinds = [
  "Slides",
  "Handbook",
  "Past paper",
  "Template",
  "Other",
] as const

export type MaterialKind = (typeof materialKinds)[number]

/** A file shared with everyone on a course (resource library). */
export type CourseMaterial = {
  id: string
  courseId: string
  title: string
  kind: string
  /** Readable size, e.g. "1.8 MB". */
  size: string
  /** ISO date it was uploaded. */
  updated: string
  fileKey: string
}

/** "820 KB", "1.8 MB". */
export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function moduleProgress(
  lessons: Lesson[],
  done: Set<string>,
): { module: string; done: number; total: number; percent: number }[] {
  const modules = [...new Set(lessons.map((l) => l.module))]
  return modules.map((module) => {
    const list = lessons.filter((l) => l.module === module)
    const finished = list.filter((l) => done.has(l.id)).length
    return {
      module,
      done: finished,
      total: list.length,
      percent: list.length ? Math.round((finished / list.length) * 100) : 0,
    }
  })
}

// ---------- Questions & quizzes ----------

export type QuestionType =
  | "Multiple choice"
  | "True / false"
  | "Short answer"
  | "Multi-select"
  | "Fill in the blank"
  | "Matching"
  | "Ordering"
  | "Numeric"
  | "Essay"
  | "File response"

export const questionTypes: QuestionType[] = [
  "Multiple choice",
  "True / false",
  "Multi-select",
  "Fill in the blank",
  "Matching",
  "Ordering",
  "Numeric",
  "Short answer",
  "Essay",
  "File response",
]

export type Question = {
  id: string
  courseId: string
  unit: string
  type: QuestionType
  text: string
  options?: string[]
  /** Index of the right option (MCQ / true-false); short answers are marked by the trainer. */
  answer?: number
  /** Right option indexes (multi-select). */
  answers?: number[]
  /** Accepted answers (fill in the blank). */
  accepted?: string[]
  /** Left → right pairs (matching). */
  pairs?: [string, string][]
  /** Items in the right order (ordering). */
  order?: string[]
  numeric?: { value: number; tolerance: number }
  tags?: string[]
  outcome?: string
  marks: number
  difficulty: "Easy" | "Medium" | "Hard"
}

/** Marked by a trainer, not automatically. */
export const manualTypes: QuestionType[] = [
  "Short answer",
  "Essay",
  "File response",
]

export const difficulties: Question["difficulty"][] = ["Easy", "Medium", "Hard"]

/** Question types answered by picking from `options`. */
export const optionTypes: QuestionType[] = [
  "Multiple choice",
  "True / false",
  "Multi-select",
]

const filled = (list: string[] | undefined) =>
  !!list && list.every((x) => x.trim().length > 0)

/**
 * Why a question cannot be saved, or null. Each type needs its own answer:
 * options and the right one, pairs, an order, accepted answers or a number.
 */
export function questionError(q: Question): string | null {
  if (q.text.trim().length < 5)
    return "Write the question (at least 5 letters)."
  if (!Number.isInteger(q.marks) || q.marks < 1 || q.marks > 100)
    return "Marks must be a whole number from 1 to 100."
  const options = q.options ?? []
  const inRange = (i: number) =>
    Number.isInteger(i) && i >= 0 && i < options.length
  switch (q.type) {
    case "Multiple choice":
      if (options.length < 2 || options.length > 6 || !filled(options))
        return "Give 2 to 6 options, none empty."
      return q.answer !== undefined && inRange(q.answer)
        ? null
        : "Mark one of the options as the right answer."
    case "True / false":
      return options.join() === "True,False" &&
        (q.answer === 0 || q.answer === 1)
        ? null
        : "Mark True or False as the right answer."
    case "Multi-select": {
      if (options.length < 2 || options.length > 6 || !filled(options))
        return "Give 2 to 6 options, none empty."
      const answers = q.answers ?? []
      return answers.length &&
        new Set(answers).size === answers.length &&
        answers.every(inRange)
        ? null
        : "Tick at least one right option."
    }
    case "Fill in the blank":
      return q.accepted?.length && filled(q.accepted)
        ? null
        : "Give at least one accepted answer."
    case "Matching": {
      const pairs = q.pairs ?? []
      return pairs.length >= 2 && pairs.every(([a, b]) => a.trim() && b.trim())
        ? null
        : "Give at least two complete pairs."
    }
    case "Ordering":
      return (q.order?.length ?? 0) >= 2 && filled(q.order)
        ? null
        : "Give at least two items in order."
    case "Numeric":
      return q.numeric &&
        Number.isFinite(q.numeric.value) &&
        Number.isFinite(q.numeric.tolerance) &&
        q.numeric.tolerance >= 0
        ? null
        : "Give the right number and an allowed difference of 0 or more."
    default:
      return null
  }
}

/** Columns of a question import file, after its header row. */
export const questionCsvColumns =
  "type, unit, question, options (a|b|c), answer (option number), marks, difficulty"

/**
 * One import row as a question (without its id), or why it cannot be one.
 * Answer is the option number, counted from 1; for Multi-select, numbers
 * joined with "|". Fill in the blank takes accepted answers in the options
 * column.
 */
export function questionFromCsv(
  cells: string[],
  courseId: string,
): { question: Question } | { error: string } {
  const [type, unit, text, options, answer, marks, difficulty] = cells.map(
    (c) => (c ?? "").trim(),
  )
  if (!questionTypes.includes(type as QuestionType))
    return { error: `Unknown type “${type}”.` }
  const t = type as QuestionType
  const list = options ? options.split("|").map((o) => o.trim()) : []
  const numbers = answer ? answer.split("|").map((n) => Number(n) - 1) : []
  const question: Question = {
    id: "",
    courseId,
    unit,
    type: t,
    text,
    options:
      t === "True / false"
        ? ["True", "False"]
        : optionTypes.includes(t)
          ? list
          : undefined,
    answer:
      t === "Multiple choice" || t === "True / false" ? numbers[0] : undefined,
    answers: t === "Multi-select" ? numbers : undefined,
    accepted: t === "Fill in the blank" ? list : undefined,
    numeric:
      t === "Numeric"
        ? { value: Number(answer || NaN), tolerance: Number(options || 0) }
        : undefined,
    marks: marks ? Number(marks) : 1,
    difficulty: difficulties.includes(difficulty as Question["difficulty"])
      ? (difficulty as Question["difficulty"])
      : "Medium",
  }
  if (t === "Matching" || t === "Ordering")
    return { error: `${t} questions are added in the editor, not by import.` }
  if (!unit) return { error: "The unit is missing." }
  const error = questionError(question)
  return error ? { error } : { question }
}

export type Response =
  number | number[] | string | string[] | Record<string, string> | null

const half = (n: number) => Math.round(n * 2) / 2
const norm = (s: string) => s.trim().toLowerCase()

export function markAnswer(
  q: Question,
  r: Response,
): { marks: number; auto: boolean } {
  if (manualTypes.includes(q.type)) return { marks: 0, auto: false }
  const full = { marks: q.marks, auto: true }
  const none = { marks: 0, auto: true }
  if (r === null || r === undefined) return none
  switch (q.type) {
    case "Multiple choice":
    case "True / false":
      return r === q.answer ? full : none
    case "Multi-select": {
      const picked = [...new Set(r as number[])].sort()
      const right = [...(q.answers ?? [])].sort()
      return picked.join() === right.join() ? full : none
    }
    case "Fill in the blank":
      return (q.accepted ?? []).some((a) => norm(a) === norm(String(r)))
        ? full
        : none
    case "Numeric": {
      const n = Number(String(r).trim())
      const target = q.numeric
      return target &&
        Number.isFinite(n) &&
        Math.abs(n - target.value) <= target.tolerance + 1e-9
        ? full
        : none
    }
    case "Matching": {
      const pairs = q.pairs ?? []
      const given = r as Record<string, string>
      const right = pairs.filter(([left, ans]) => given[left] === ans).length
      return {
        marks: pairs.length ? half((q.marks * right) / pairs.length) : 0,
        auto: true,
      }
    }
    case "Ordering": {
      const order = q.order ?? []
      const given = r as string[]
      const right = order.filter((item, i) => given[i] === item).length
      return {
        marks: order.length ? half((q.marks * right) / order.length) : 0,
        auto: true,
      }
    }
    default:
      return none
  }
}

/**
 * Quiz total. With `negative`, a wrong auto-marked answer loses that share of
 * the question's marks; unanswered questions lose nothing; the total never
 * goes below 0.
 */
export function quizScore(
  items: { q: Question; r: Response }[],
  opts: { negative?: number } = {},
): { score: number; max: number; pendingManual: number } {
  let score = 0
  let pendingManual = 0
  for (const { q, r } of items) {
    const result = markAnswer(q, r)
    if (!result.auto) {
      if (r !== null) pendingManual++
      continue
    }
    score += result.marks
    if (r !== null && result.marks === 0 && opts.negative)
      score -= q.marks * opts.negative
  }
  return {
    score: Math.max(0, Math.round(score * 100) / 100),
    max: items.reduce((n, i) => n + i.q.marks, 0),
    pendingManual,
  }
}

function seeded(seed: string) {
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  return () => {
    s = (s * 1103515245 + 12345) >>> 0
    return s / 2 ** 32
  }
}

/** Questions drawn from each pool; the same seed (student + quiz) always gets the same set. */
export function drawFromPools(
  pools: { id: string; questionIds: string[]; draw: number }[],
  seed: string,
): string[] {
  return pools.flatMap((pool) => {
    const r = seeded(`${seed}:${pool.id}`)
    const ids = [...pool.questionIds]
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
    }
    return ids.slice(0, Math.min(pool.draw, ids.length))
  })
}

/** A question as a student sees it while answering: never the answer key. */
export type AttemptQuestion = {
  id: string
  type: QuestionType
  text: string
  unit: string
  marks: number
  options?: string[]
  /** Matching: the left items in order, and the right items sorted. */
  lefts?: string[]
  rights?: string[]
  /** Ordering: the items, sorted. */
  items?: string[]
}

const byText = (list: string[]) => [...list].sort((a, b) => a.localeCompare(b))

export function attemptQuestion(q: Question): AttemptQuestion {
  const pairs = q.pairs ?? []
  return {
    id: q.id,
    type: q.type,
    text: q.text,
    unit: q.unit,
    marks: q.marks,
    ...(q.options ? { options: q.options } : {}),
    ...(q.type === "Matching"
      ? {
          lefts: pairs.map(([l]) => l),
          rights: byText(pairs.map(([, r]) => r)),
        }
      : {}),
    ...(q.type === "Ordering" ? { items: byText(q.order ?? []) } : {}),
  }
}

/** Whether a response has the shape its question type takes. */
export function responseFits(q: Question, r: Response): boolean {
  if (r === null) return true
  const option = (k: unknown) =>
    Number.isInteger(k) &&
    (k as number) >= 0 &&
    (k as number) < (q.options?.length ?? 0)
  switch (q.type) {
    case "Multiple choice":
    case "True / false":
      return option(r)
    case "Multi-select":
      return Array.isArray(r) && r.every(option)
    case "Matching": {
      if (typeof r !== "object" || Array.isArray(r)) return false
      const lefts = new Set((q.pairs ?? []).map(([l]) => l))
      return Object.entries(r).every(
        ([l, v]) => lefts.has(l) && typeof v === "string",
      )
    }
    case "Ordering":
      return (
        Array.isArray(r) &&
        r.every((x) => typeof x === "string") &&
        byText(r as string[]).join("\n") === byText(q.order ?? []).join("\n")
      )
    default:
      return typeof r === "string"
  }
}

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

export type ReviewMode = "Answers and marks" | "Marks only" | "Nothing"

export const reviewModes: ReviewMode[] = [
  "Answers and marks",
  "Marks only",
  "Nothing",
]

/** Share of a question's marks lost for a wrong objective answer. */
export const negativeFractions = [0, 0.25, 0.5] as const

/** A quiz's exam options. */
export type QuizOptions = {
  /** Questions each student gets, drawn at random from the chosen ones; null for all. */
  draw: number | null
  /** Questions grouped into a section per unit. */
  sectionsByUnit: boolean
  negative: (typeof negativeFractions)[number]
  perQuestionSeconds: number | null
  /** What students see after submitting. */
  review: ReviewMode
  /** Full screen, with leaving the tab recorded. */
  lockdown: boolean
}

export const defaultQuizOptions: QuizOptions = {
  draw: null,
  sectionsByUnit: false,
  negative: 0,
  perQuestionSeconds: null,
  review: "Answers and marks",
  lockdown: false,
}

// ---------- Unit marks ----------

export type UnitGrade = "Distinction" | "Merit" | "Pass" | "Refer"

/** Pearson grade for a unit score out of 100 (the bands on the grade rules page). */
export function gradeFor(score: number): UnitGrade {
  return bandFor(score, gradeRules).grade as UnitGrade
}

export type MarksStatus =
  "Draft" | "Sent for approval" | "Approved" | "Returned"

// ---------- Assignments & gradebook ----------

const dayMs = 86_400_000

/** Percent taken off a late submission (per day late, capped). */
export type AssignmentStatus = "Draft" | "Published" | "Closed"

export type SubmissionStatus = "Not submitted" | "Submitted" | "Late" | "Marked"

/** One student's line on an assignment (submitted or not). */
export type Submission = {
  /** The stored submission (absent until the student hands in). */
  id?: string
  assignmentId: string
  studentId: string
  /** The student number shown to staff, e.g. BO-0001. */
  studentNo: string
  name: string
  status: SubmissionStatus
  /** Campus date it was handed in. */
  submittedOn?: string
  /** Handed in after the due time (stays true once marked). */
  late?: boolean
  /** Stored file key (read through /api/files/<key>). */
  file?: string
  marks?: number
  feedback?: string
}

/**
 * Marks after a late penalty: `percent` off what was given, rounded, never
 * below 0. On-time work keeps its marks.
 */
export function afterLatePenalty(
  given: number,
  late: boolean,
  percent: number,
): number {
  if (!late || !percent) return given
  return Math.max(0, Math.round(given * (1 - percent / 100)))
}

/** Rubric points scaled to an assignment's marks. */
export function rubricMarks(
  r: Rubric,
  picks: Record<string, number>,
  maxMarks: number,
): number {
  const { score, max } = rubricScore(r, picks)
  return max ? Math.round((score / max) * maxMarks) : 0
}

/**
 * Why a rubric cannot mark an assignment, or null: its top score may not be
 * more than the assignment's marks.
 */
export function rubricFitError(
  rubric: Rubric,
  maxMarks: number,
): string | null {
  const top = Object.fromEntries(
    rubric.criteria.map((c) => [c.id, c.levels.length - 1]),
  )
  const { max } = rubricScore(rubric, top)
  return max > maxMarks
    ? `The rubric's top score (${max}) is more than the assignment's ${maxMarks} marks.`
    : null
}

export function latePenalty(
  due: string,
  submittedOn: string,
  rule: { perDay: number; max: number },
): number {
  const days = Math.ceil((Date.parse(submittedOn) - Date.parse(due)) / dayMs)
  return days > 0 ? Math.min(rule.max, days * rule.perDay) : 0
}

export type Rubric = {
  id: string
  title: string
  criteria: {
    id: string
    name: string
    levels: { label: string; points: number }[]
  }[]
}

/** `picks`: criterion id → chosen level index. */
export function rubricScore(
  r: Rubric,
  picks: Record<string, number>,
): { score: number; max: number } {
  let score = 0
  let max = 0
  for (const c of r.criteria) {
    max += Math.max(...c.levels.map((l) => l.points))
    const pick = picks[c.id]
    if (pick !== undefined) score += c.levels[pick]?.points ?? 0
  }
  return { score, max }
}

/** Category percent: marks over the possible marks of the items already marked. */
export function categoryPercent(
  items: { id: string; max: number }[],
  scores: Record<string, number | undefined>,
): number | undefined {
  const marked = items.filter((i) => scores[i.id] !== undefined)
  const max = marked.reduce((n, i) => n + i.max, 0)
  if (!marked.length || max <= 0) return undefined
  const got = marked.reduce((n, i) => n + scores[i.id]!, 0)
  return Math.round((got / max) * 1000) / 10
}

/**
 * Weighted total of category percents. Categories without marks are left out
 * and the weights of the rest are scaled; null when nothing is marked.
 */
export function weightedTotal(
  categories: { id: string; weight: number }[],
  scores: Record<string, number | undefined>,
): number | null {
  const marked = categories.filter((c) => scores[c.id] !== undefined)
  const weight = marked.reduce((n, c) => n + c.weight, 0)
  if (!marked.length || weight <= 0) return null
  const total =
    marked.reduce((n, c) => n + c.weight * scores[c.id]!, 0) / weight
  return Math.round(total * 10) / 10
}
