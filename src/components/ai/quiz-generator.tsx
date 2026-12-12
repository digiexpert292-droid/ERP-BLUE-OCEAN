"use client"

import { useState, useTransition } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { AiBadge } from "@/components/ai/ai-badge"
import { useOptionalAi } from "@/components/ai/ai-provider"
import { runQuiz } from "@/lib/ai/actions"
import type { QuizDraft } from "@/lib/ai/engine"
import type { Question } from "@/lib/lms-rules"

/**
 * Drafts five questions on a topic. Nothing reaches the bank until the
 * trainer ticks the drafts to keep and adds them.
 */
export function QuizGenerator({
  courseId,
  units,
  onAdd,
}: {
  courseId: string
  units: string[]
  onAdd: (questions: Question[]) => void
}) {
  const ai = useOptionalAi()
  const [open, setOpen] = useState(false)
  const [topic, setTopic] = useState("")
  const [unit, setUnit] = useState(units[0] ?? "")
  const [drafts, setDrafts] = useState<QuizDraft[]>([])
  const [keep, setKeep] = useState<number[]>([])
  const [pending, start] = useTransition()

  if (!ai?.visible("quiz")) return null

  function generate() {
    const blocked = ai!.blocked("quiz")
    if (blocked) return toast.error(blocked)
    start(async () => {
      const res = await runQuiz(topic)
      if (!res.ok) return void toast.error(res.error)
      ai!.spend(res.cost)
      setDrafts(res.data)
      setKeep(res.data.map((_, i) => i))
    })
  }

  function add() {
    const stamp = Date.now()
    const chosen = drafts.filter((_, i) => keep.includes(i))
    onAdd(
      chosen.map((d, i) => ({
        id: `q-ai-${stamp}-${i}`,
        courseId,
        unit,
        type: d.options.length === 2 ? "True / false" : "Multiple choice",
        text: d.question,
        options: d.options,
        answer: d.answer,
        tags: ["ai-draft"],
        marks: 1,
        difficulty: "Medium",
      })),
    )
    setOpen(false)
    setDrafts([])
    setTopic("")
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Sparkles /> Generate with AI
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate questions with AI</DialogTitle>
            <DialogDescription>
              Five drafts on your topic for 40 credits. Check each one; only the
              ticked drafts are added.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputField
              id="ai-topic"
              label="Topic"
              value={topic}
              placeholder="e.g. Binary search"
              maxLength={120}
              onChange={setTopic}
            />
            <ChoiceField
              id="ai-unit"
              label="Unit"
              value={unit}
              options={units.map((u) => ({ value: u, label: u }))}
              onChange={setUnit}
            />
          </div>
          <Button
            variant="outline"
            className="w-fit"
            onClick={generate}
            disabled={pending}
          >
            {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {drafts.length ? "Generate again" : "Generate"}
          </Button>
          {drafts.length > 0 && (
            <div className="grid max-h-80 gap-2 overflow-y-auto">
              <AiBadge className="w-fit" />
              {drafts.map((d, i) => (
                <label
                  key={i}
                  htmlFor={`draft-${i}`}
                  className="flex items-start gap-2 rounded-md border p-2 text-sm"
                >
                  <Checkbox
                    id={`draft-${i}`}
                    checked={keep.includes(i)}
                    onCheckedChange={(v) =>
                      setKeep((k) =>
                        v === true ? [...k, i] : k.filter((x) => x !== i),
                      )
                    }
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-medium">{d.question}</span>
                    <span className="block text-xs text-muted-foreground">
                      {d.options
                        .map((o, k) => (k === d.answer ? `✓ ${o}` : o))
                        .join(" · ")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={add} disabled={!keep.length || !drafts.length}>
              Add {drafts.length ? keep.length : ""} to bank
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
