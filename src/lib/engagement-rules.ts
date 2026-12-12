import { addDays } from "@/lib/time"

// Engagement rules: points, badges, streaks and leaderboards; learning paths;
// syllabus coverage; survey results; discussion thread status. Data-free.

// ---------- Gamification ----------

export type PointEvent = {
  kind:
    "lesson" | "quiz" | "assignment" | "post" | "answer-accepted" | "streak-day"
  at: string
}

export const pointValues: Record<PointEvent["kind"], number> = {
  lesson: 10,
  quiz: 20,
  assignment: 30,
  post: 5,
  "answer-accepted": 15,
  "streak-day": 2,
}

export function pointsFor(events: PointEvent[]): number {
  return events.reduce((n, e) => n + pointValues[e.kind], 0)
}

export type Badge = {
  id: string
  name: string
  description: string
  rule: { kind: PointEvent["kind"] | "points" | "streak"; atLeast: number }
}

export function badgesEarned(
  badges: Badge[],
  stats: {
    counts: Partial<Record<PointEvent["kind"], number>>
    points: number
    streak: number
  },
): string[] {
  const value = (kind: Badge["rule"]["kind"]) =>
    kind === "points"
      ? stats.points
      : kind === "streak"
        ? stats.streak
        : (stats.counts[kind] ?? 0)
  return badges
    .filter((b) => value(b.rule.kind) >= b.rule.atLeast)
    .map((b) => b.id)
}

/** The fixed badge set (Call 3): worked out on each visit, never stored. */
export const defaultBadges: Badge[] = [
  {
    id: "first-steps",
    name: "First steps",
    description: "Finish 3 lessons",
    rule: { kind: "lesson", atLeast: 3 },
  },
  {
    id: "quiz-whiz",
    name: "Quiz whiz",
    description: "Take 3 quizzes",
    rule: { kind: "quiz", atLeast: 3 },
  },
  {
    id: "on-fire",
    name: "On fire",
    description: "A 5-day learning streak",
    rule: { kind: "streak", atLeast: 5 },
  },
  {
    id: "helper",
    name: "Helper",
    description: "Have an answer accepted",
    rule: { kind: "answer-accepted", atLeast: 1 },
  },
  {
    id: "century",
    name: "Century",
    description: "Earn 100 points",
    rule: { kind: "points", atLeast: 100 },
  },
  {
    id: "talker",
    name: "Talker",
    description: "Write 5 forum posts",
    rule: { kind: "post", atLeast: 5 },
  },
]

/**
 * Consecutive active days ending today, or yesterday when today has no
 * activity yet (the streak is still alive until the day ends).
 */
export function streak(
  activeDays: string[],
  today: string,
): { days: number; alive: boolean } {
  const days = new Set(activeDays)
  let day = days.has(today) ? today : addDays(today, -1)
  if (!days.has(day)) return { days: 0, alive: false }
  let count = 0
  while (days.has(day)) {
    count++
    day = addDays(day, -1)
  }
  return { days: count, alive: true }
}

/**
 * Class leaderboard. Students who opted out are left out (except for
 * themselves); equal points share a rank.
 */
export function leaderboard(
  rows: { id: string; name: string; points: number }[],
  optedOut: Set<string>,
  viewerId: string,
): {
  id: string
  name: string
  points: number
  rank: number
  isYou: boolean
}[] {
  const shown = rows.filter((r) => !optedOut.has(r.id) || r.id === viewerId)
  return shown
    .map((r) => ({
      ...r,
      rank: 1 + shown.filter((o) => o.points > r.points).length,
      isYou: r.id === viewerId,
    }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
}

// ---------- Learning paths & syllabus ----------

export function pathProgress(
  path: { courses: { courseId: string; required: boolean }[] },
  completed: Set<string>,
): {
  done: number
  required: number
  requiredDone: number
  percent: number
  certificate: boolean
} {
  const done = path.courses.filter((c) => completed.has(c.courseId)).length
  const required = path.courses.filter((c) => c.required)
  const requiredDone = required.filter((c) => completed.has(c.courseId)).length
  return {
    done,
    required: required.length,
    requiredDone,
    percent: path.courses.length
      ? Math.round((done / path.courses.length) * 100)
      : 0,
    certificate: requiredDone === required.length,
  }
}

export function coverage(
  topics: string[],
  taught: Set<string>,
): { taught: number; total: number; percent: number } {
  const n = topics.filter((t) => taught.has(t)).length
  return {
    taught: n,
    total: topics.length,
    percent: topics.length ? Math.round((n / topics.length) * 100) : 0,
  }
}

/** How much of a term has passed (0–100), to compare with syllabus coverage. */
export function expectedShare(
  start: string,
  end: string,
  today: string,
): number {
  const from = Date.parse(start)
  const to = Date.parse(end)
  const now = Date.parse(today)
  if (!(to > from)) return 0
  return Math.round(Math.min(1, Math.max(0, (now - from) / (to - from))) * 100)
}

// ---------- Surveys ----------

export type SurveyQuestion = {
  id: string
  kind: "rating" | "choice" | "text"
  text: string
  options?: string[]
}

export type SurveyResponse = {
  respondentId: string
  respondentName: string
  answers: Record<string, string | number>
}

export type QuestionSummary = {
  questionId: string
  average?: number
  counts?: Record<string, number>
  comments?: { text: string; by?: string }[]
}

/** Results per question; anonymous surveys never carry a name. */
export function surveySummary(
  questions: SurveyQuestion[],
  responses: SurveyResponse[],
  anonymous: boolean,
): QuestionSummary[] {
  return questions.map((q) => {
    const answered = responses.filter((r) => r.answers[q.id] !== undefined)
    if (q.kind === "rating") {
      const values = answered.map((r) => Number(r.answers[q.id]))
      return {
        questionId: q.id,
        average: values.length
          ? Math.round(
              (values.reduce((a, b) => a + b, 0) / values.length) * 10,
            ) / 10
          : undefined,
      }
    }
    if (q.kind === "choice")
      return {
        questionId: q.id,
        counts: Object.fromEntries(
          (q.options ?? []).map((o) => [
            o,
            answered.filter((r) => r.answers[q.id] === o).length,
          ]),
        ),
      }
    return {
      questionId: q.id,
      comments: answered
        .filter((r) => String(r.answers[q.id]).trim())
        .map((r) =>
          anonymous
            ? { text: String(r.answers[q.id]) }
            : { text: String(r.answers[q.id]), by: r.respondentName },
        ),
    }
  })
}

// ---------- Discussions ----------

export type ThreadStatus = "Open" | "Answered" | "Hidden"

export function threadStatus(t: {
  hidden: boolean
  acceptedPostId?: string
}): ThreadStatus {
  if (t.hidden) return "Hidden"
  return t.acceptedPostId ? "Answered" : "Open"
}
