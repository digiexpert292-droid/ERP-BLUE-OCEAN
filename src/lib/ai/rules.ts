import { formatMoney } from "@/lib/format"

/**
 * Pure AI add-on rules: the feature catalogue with credit costs, whether a
 * feature may run, the credit meter, and at-risk scoring. Data-free, so
 * client and server code can both use it.
 */

export type AiFeature =
  "assistant" | "quiz" | "feedback" | "summary" | "at-risk"

export const aiFeatures: {
  id: AiFeature
  label: string
  cost: number
  description: string
}[] = [
  {
    id: "assistant",
    label: "Assistant",
    cost: 5,
    description: "Answers questions about your data from the side panel.",
  },
  {
    id: "quiz",
    label: "Quiz generator",
    cost: 40,
    description: "Drafts five questions on a topic for the question bank.",
  },
  {
    id: "feedback",
    label: "Feedback drafts",
    cost: 15,
    description:
      "Writes a feedback comment when marking. Never sets the grade.",
  },
  {
    id: "summary",
    label: "Daily summary",
    cost: 20,
    description: "Sums up attendance, fees and admissions on the dashboard.",
  },
  {
    id: "at-risk",
    label: "At-risk students",
    cost: 30,
    description: "Flags students from attendance, marks and overdue fees.",
  },
]

export const featureById = (id: AiFeature) =>
  aiFeatures.find((f) => f.id === id)!

export type AiState = {
  moduleOn: boolean
  used: number
  limit: number
  off: AiFeature[]
}

export function canRun(s: AiState, f: AiFeature): string | null {
  if (!s.moduleOn) return "The AI assistant isn't in your plan."
  const feature = featureById(f)
  if (s.off.includes(f))
    return `${feature.label} is switched off in AI settings.`
  const left = Math.max(0, s.limit - s.used)
  return feature.cost > left
    ? `Not enough AI credits: ${feature.label} needs ${feature.cost}, ${left} left this month.`
    : null
}

const LOW_AT = 80

export function creditMeter(
  used: number,
  limit: number,
): { left: number; percent: number; tone: "ok" | "low" | "out" } {
  const left = Math.max(0, limit - used)
  const percent =
    limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100
  const tone = left === 0 ? "out" : percent >= LOW_AT ? "low" : "ok"
  return { left, percent, tone }
}

// ------------------------------------------------------------------ At risk

export const RISK_ATTENDANCE = 75
export const RISK_AVERAGE = 50

export type Risk = { level: "High" | "Medium" | "None"; reasons: string[] }

export function riskFor(x: {
  attendance?: number
  average?: number
  overdue?: number
}): Risk {
  const reasons: string[] = []
  if (x.attendance !== undefined && x.attendance < RISK_ATTENDANCE)
    reasons.push(`Attendance ${x.attendance}% (below ${RISK_ATTENDANCE}%)`)
  if (x.average !== undefined && x.average < RISK_AVERAGE)
    reasons.push(`Average mark ${x.average}% (below ${RISK_AVERAGE}%)`)
  if (x.overdue !== undefined && x.overdue > 0)
    reasons.push(`Fees overdue ${formatMoney(x.overdue)}`)
  const level =
    reasons.length >= 2 ? "High" : reasons.length === 1 ? "Medium" : "None"
  return { level, reasons }
}
