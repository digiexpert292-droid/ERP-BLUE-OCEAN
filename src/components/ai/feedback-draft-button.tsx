"use client"

import { useTransition } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useOptionalAi } from "@/components/ai/ai-provider"
import { runFeedback } from "@/lib/ai/actions"

/**
 * Writes a feedback draft into the marker's feedback box. It never touches
 * the marks; the trainer edits the text and saves it themselves.
 */
export function FeedbackDraftButton({
  student,
  assignment,
  score,
  max,
  onDraft,
}: {
  student: string
  assignment: string
  score?: number
  max: number
  onDraft: (text: string) => void
}) {
  const ai = useOptionalAi()
  const [pending, start] = useTransition()
  if (!ai?.visible("feedback")) return null

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => {
        const blocked = ai.blocked("feedback")
        if (blocked) return toast.error(blocked)
        start(async () => {
          const res = await runFeedback({ student, assignment, score, max })
          if (!res.ok) return void toast.error(res.error)
          ai.spend(res.cost)
          onDraft(res.data)
          toast.success("Feedback drafted — check it before saving")
        })
      }}
    >
      {pending ? (
        <Loader2 className="animate-spin" />
      ) : (
        <Sparkles className="text-violet-600" />
      )}
      Draft feedback
    </Button>
  )
}
