import type { Risk } from "@/lib/ai/rules"

// Shapes the AI features return. The work happens on the server
// (src/server/modules/ai/features.ts) with a real model call.

export type AiAnswer = {
  text: string
  items?: { title: string; detail: string }[]
}

export type QuizDraft = { question: string; options: string[]; answer: number }

export type AtRiskStudent = {
  id: string
  /** Printed student number, e.g. "BO-0005". */
  studentNo: string
  name: string
  batch: string
  risk: Risk
}
