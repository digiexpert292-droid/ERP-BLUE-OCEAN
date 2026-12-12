import "server-only"
import { z } from "zod"
import type { AiAnswer, AtRiskStudent, QuizDraft } from "@/lib/ai/engine"
import { riskFor, type AiFeature } from "@/lib/ai/rules"
import { formatMoney } from "@/lib/format"
import type { ModuleKey } from "@/lib/rbac"
import { addDays, campusInstant, campusToday } from "@/lib/time"
import { ActionError } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import {
  AccessError,
  canDo,
  requireModule,
  requirePermission,
  requireViewer,
} from "@/server/guards/guards"
import { complete } from "@/server/integrations/ai"
import { transcriptRows } from "@/server/modules/exams/transcripts"
import { listDues } from "@/server/modules/fees/dues"
import { studentRates } from "@/server/modules/schedule/attendance-stats"
import { blockedReason, spendCredits } from "./usage"

// AI features. Each call: access check → can it run (key, plan, switch,
// credits) → model call outside any transaction → credits taken only after a
// good reply. The model sees summary numbers the viewer may already see,
// never contact details. Inputs are clipped to 300 characters.

export type AiResult<T> =
  { ok: true; data: T; cost: number } | { ok: false; error: string }

const MAX_INPUT = 300
const clip = (s: string) => s.trim().slice(0, MAX_INPUT)

const SYSTEM = [
  "You help staff at a further-education institute in Pakistan (Blue Ocean Campus).",
  "Be brief, plain and practical. Never invent student names, numbers or facts you were not given.",
  "Every answer is a suggestion a person checks before using.",
].join(" ")

async function run<T>(
  ctx: Context,
  feature: AiFeature,
  permission: { module: ModuleKey; level: "view" | "full" } | null,
  call: () => Promise<T>,
): Promise<AiResult<T>> {
  try {
    requireViewer(ctx)
    requireModule(ctx, "ai")
    if (permission)
      await requirePermission(ctx, permission.module, permission.level)
    const why = await blockedReason(ctx, feature)
    if (why) return { ok: false, error: why }
    const data = await call()
    const cost = await ctx.db.$transaction((tx) =>
      spendCredits(tx, ctx, feature),
    )
    return { ok: true, data, cost }
  } catch (error) {
    if (error instanceof AccessError || error instanceof ActionError)
      return { ok: false, error: error.message }
    console.error("[ai]", error)
    return { ok: false, error: "Something went wrong. Please try again." }
  }
}

// ---------------------------------------------------------------- Assistant

export async function runAssistantFor(
  ctx: Context,
  x: { question: string; screen: string },
): Promise<AiResult<AiAnswer>> {
  const question = clip(x.question)
  if (!question) return { ok: false, error: "Ask a question first." }
  return run(ctx, "assistant", null, async () => ({
    text: await complete({
      system: SYSTEM,
      prompt: `Screen: ${clip(x.screen)}\nQuestion: ${question}\n\nAnswer in under 150 words. If the answer needs data you don't have, say which screen in the portal shows it.`,
      maxTokens: 2000,
    }),
  }))
}

// --------------------------------------------------------------------- Quiz

const quizShape = z
  .array(
    z.object({
      question: z.string().min(3).max(300),
      options: z.array(z.string().min(1).max(160)).length(4),
      answer: z.number().int().min(0).max(3),
    }),
  )
  .length(5)

/** Parses the model's reply; a bad shape is refused, never shown. */
export function parseQuiz(reply: string): QuizDraft[] {
  const start = reply.indexOf("[")
  const end = reply.lastIndexOf("]")
  try {
    return quizShape.parse(JSON.parse(reply.slice(start, end + 1)))
  } catch {
    throw new ActionError(
      "The AI reply could not be read as a quiz. Try again.",
    )
  }
}

export async function runQuizFor(
  ctx: Context,
  x: { topic: string },
): Promise<AiResult<QuizDraft[]>> {
  const topic = clip(x.topic)
  if (!topic) return { ok: false, error: "Enter a topic first." }
  return run(ctx, "quiz", { module: "assessments", level: "full" }, async () =>
    parseQuiz(
      await complete({
        system: SYSTEM,
        prompt: `Write 5 multiple-choice questions on: ${topic}.\nReply with JSON only: an array of 5 objects {"question": string, "options": [4 strings], "answer": index 0-3 of the correct option}.`,
        maxTokens: 4000,
      }),
    ),
  )
}

// ----------------------------------------------------------------- Feedback

export async function runFeedbackFor(
  ctx: Context,
  x: { student: string; assignment: string; score?: number; max?: number },
): Promise<AiResult<string>> {
  const first = clip(x.student).split(" ")[0] || "Student"
  const mark =
    x.score !== undefined && x.max ? ` The mark is ${x.score} / ${x.max}.` : ""
  return run(ctx, "feedback", { module: "assessments", level: "view" }, () =>
    complete({
      system: SYSTEM,
      prompt: `Draft a short, kind feedback comment (2-3 sentences) for ${first} on the assignment "${clip(x.assignment)}".${mark} Do not state or change the grade.`,
      maxTokens: 1000,
    }),
  )
}

// ------------------------------------------------------------ Daily summary

/** The numbers the viewer may see, from the database. */
export async function summaryNumbers(ctx: Context) {
  const today = campusToday()
  const [attendance, fees, staff, students, timetable] = await Promise.all([
    canDo(ctx, "attendance", "view"),
    canDo(ctx, "fees", "view"),
    canDo(ctx, "staff", "view"),
    canDo(ctx, "students", "view"),
    canDo(ctx, "timetable", "view"),
  ])
  const lines: { title: string; detail: string }[] = []
  if (attendance) {
    const rates = [...(await studentRates(ctx)).values()].filter(
      (r): r is number => r !== null,
    )
    const low = rates.filter((r) => r < 75).length
    const avg = rates.length
      ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length)
      : null
    lines.push({
      title: "Attendance",
      detail:
        avg === null
          ? "No attendance marked yet."
          : `Average ${avg}%; ${low} students below 75%.`,
    })
  }
  if (fees) {
    const overdue = await listDues(ctx, { status: "Overdue" }).catch(() => [])
    const total = overdue.reduce((n, d) => n + d.outstanding, 0)
    lines.push({
      title: "Fees",
      detail: `${formatMoney(total)} overdue across ${new Set(overdue.map((d) => d.studentId)).size} students.`,
    })
  }
  if (staff) {
    const pending = await ctx.db.leaveRequest.count({
      where: { status: "PENDING" },
    })
    lines.push({ title: "Leave", detail: `${pending} leave requests waiting.` })
  }
  if (students) {
    const open = await ctx.db.ticket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
    })
    lines.push({ title: "Support", detail: `${open} open tickets.` })
  }
  if (timetable) {
    const classes = await ctx.db.classSession.count({
      where: {
        startsAt: {
          gte: campusInstant(today, "00:00"),
          lt: campusInstant(addDays(today, 1), "00:00"),
        },
        status: { not: "CANCELLED" },
      },
    })
    lines.push({ title: "Classes", detail: `${classes} classes today.` })
  }
  return lines
}

export async function runSummaryFor(ctx: Context): Promise<AiResult<AiAnswer>> {
  return run(ctx, "summary", null, async () => {
    const items = await summaryNumbers(ctx)
    if (!items.length)
      throw new ActionError("There is nothing you can see to summarise.")
    const text = await complete({
      system: SYSTEM,
      prompt: `Today's figures:\n${items.map((i) => `- ${i.title}: ${i.detail}`).join("\n")}\n\nWrite one or two sentences on what needs attention today. No lists.`,
      maxTokens: 1000,
    })
    return { text, items }
  })
}

// ---------------------------------------------------------------- At risk

const rank = { High: 0, Medium: 1, None: 2 }

/** Rules on real attendance, published results and overdue fees (no model). */
export async function atRiskStudents(ctx: Context): Promise<AtRiskStudent[]> {
  await requirePermission(ctx, "students", "full")
  const [rates, results, dues] = await Promise.all([
    studentRates(ctx),
    transcriptRows(ctx).catch(() => []),
    listDues(ctx, { status: "Overdue" }).catch(() => []),
  ])
  const average = new Map(results.map((r) => [r.id, r.average]))
  const owed = new Map<string, number>()
  for (const d of dues)
    owed.set(d.studentId, (owed.get(d.studentId) ?? 0) + d.outstanding)
  const ids = [...new Set([...rates.keys(), ...average.keys(), ...owed.keys()])]
  if (!ids.length) return []
  const students = await ctx.db.student.findMany({
    where: { id: { in: ids }, status: { notIn: ["WITHDRAWN", "COMPLETED"] } },
    select: {
      id: true,
      studentNo: true,
      name: true,
      enrolments: {
        where: { status: { not: "CANCELLED" } },
        orderBy: { enrolledOn: "desc" },
        take: 1,
        select: { batch: { select: { code: true } } },
      },
    },
  })
  return students
    .map((s) => ({
      id: s.id,
      studentNo: s.studentNo,
      name: s.name,
      batch: s.enrolments[0]?.batch.code ?? "—",
      risk: riskFor({
        attendance: rates.get(s.id) ?? undefined,
        average: average.get(s.id) ?? undefined,
        overdue: owed.get(s.id),
      }),
    }))
    .filter((s) => s.risk.level !== "None")
    .sort(
      (a, b) =>
        rank[a.risk.level] - rank[b.risk.level] ||
        b.risk.reasons.length - a.risk.reasons.length ||
        a.name.localeCompare(b.name),
    )
}
