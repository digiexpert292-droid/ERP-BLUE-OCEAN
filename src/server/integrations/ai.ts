import "server-only"
import Anthropic from "@anthropic-ai/sdk"
import { ActionError } from "@/server/actions/define-action"

// The one way to the AI model. Without ANTHROPIC_API_KEY every AI feature
// says "AI is off" — there is no fake output.

export const AI_MODEL = "claude-sonnet-5-5"
const TIMEOUT_MS = 30_000

export const aiReady = () => Boolean(process.env.ANTHROPIC_API_KEY)

let client: Anthropic | null = null

export async function complete(x: {
  system: string
  prompt: string
  maxTokens: number
}): Promise<string> {
  if (!aiReady()) throw new ActionError("AI is off")
  client ??= new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 })
  try {
    const response = await client.beta.messages.create({
      model: AI_MODEL,
      max_tokens: x.maxTokens,
      system: x.system,
      output_config: { effort: "low" },
      // A declined request is retried on a suitable model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: x.prompt }],
    })
    if (response.stop_reason === "refusal")
      throw new ActionError("The AI could not answer that. Try rephrasing.")
    const text = response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim()
    if (!text) throw new ActionError("The AI gave an empty answer. Try again.")
    return text
  } catch (error) {
    if (error instanceof ActionError) throw error
    console.error("[ai]", error instanceof Error ? error.message : error)
    throw new ActionError("The AI service is not responding. Try again.")
  }
}
