"use server"

import type { AiAnswer, QuizDraft } from "@/lib/ai/engine"
import type { AiFeature } from "@/lib/ai/rules"
import { getContext } from "@/server/context/context"
import {
  runAssistantFor,
  runFeedbackFor,
  runQuizFor,
  runSummaryFor,
  type AiResult,
} from "@/server/modules/ai/features"
import {
  aiState,
  setAiFeatureFor,
  type AiServerState,
} from "@/server/modules/ai/usage"

// The only way client components reach the AI features. Access, the plan,
// switches and credits are all checked on the server.

export type { AiResult }

export async function loadAiState(): Promise<AiServerState | null> {
  const ctx = await getContext()
  return ctx.viewer ? aiState(ctx) : null
}

export async function setAiFeature(feature: AiFeature, on: boolean) {
  return setAiFeatureFor(await getContext(), { feature, on })
}

export async function runAssistant(
  question: string,
  screen: string,
): Promise<AiResult<AiAnswer>> {
  return runAssistantFor(await getContext(), { question, screen })
}

export async function runQuiz(topic: string): Promise<AiResult<QuizDraft[]>> {
  return runQuizFor(await getContext(), { topic })
}

export async function runFeedback(x: {
  student: string
  assignment: string
  score?: number
  max?: number
}): Promise<AiResult<string>> {
  return runFeedbackFor(await getContext(), x)
}

export async function runSummary(): Promise<AiResult<AiAnswer>> {
  return runSummaryFor(await getContext())
}
