"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Loader2, Send, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Progress } from "@/components/ui/progress"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { AiBadge } from "@/components/ai/ai-badge"
import { useOptionalAi } from "@/components/ai/ai-provider"
import { runAssistant } from "@/lib/ai/actions"
import type { AiAnswer } from "@/lib/ai/engine"
import { formatNumber } from "@/lib/format"

type Turn = { question: string; answer: AiAnswer }

const suggestions = [
  "Who is below 75% attendance?",
  "Show overdue fees",
  "Explain this screen",
  "Draft a message about the winter holidays",
]

/** "Ask AI" topbar button and side panel; Ctrl+J / ⌘J opens it. */
export function AssistantPanel({ screen }: { screen: string }) {
  const ai = useOptionalAi()
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState("")
  const [turns, setTurns] = useState<Turn[]>([])
  const [pending, start] = useTransition()
  const end = useRef<HTMLDivElement>(null)
  const shown = !!ai?.visible("assistant")

  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [shown])

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [turns, pending])

  if (!ai || !shown) return null

  function ask(text: string) {
    const q = text.trim()
    if (!q || pending) return
    const blocked = ai!.blocked("assistant")
    if (blocked) return toast.error(blocked)
    start(async () => {
      const res = await runAssistant(q, screen)
      if (!res.ok) return void toast.error(res.error)
      ai!.spend(res.cost)
      setTurns((list) => [...list, { question: q, answer: res.data }])
      setQuestion("")
    })
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() => setOpen(true)}
        aria-label="Ask AI (Ctrl+J)"
      >
        <Sparkles className="text-violet-600" />
        <span className="hidden md:inline">Ask AI</span>
        <Kbd className="hidden xl:inline-flex">Ctrl J</Kbd>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 sm:max-w-md">
          <SheetHeader className="border-b">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-violet-600" /> AI assistant
            </SheetTitle>
            <SheetDescription>
              Answers come from your institute&apos;s data. Check them before
              acting.
            </SheetDescription>
            <div className="grid gap-1 pt-1">
              <Progress value={ai.meter.percent} />
              <p className="text-xs text-muted-foreground">
                {formatNumber(ai.meter.left)} credits left this month · 5 per
                question
              </p>
            </div>
          </SheetHeader>

          <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4 text-sm">
            {!turns.length && (
              <div className="grid gap-2">
                <p className="text-muted-foreground">Try asking:</p>
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="rounded-md border px-3 py-2 text-left hover:bg-muted/50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className="grid gap-2">
                <p className="ms-auto max-w-[85%] rounded-lg bg-navy-700 px-3 py-2 text-white">
                  {t.question}
                </p>
                <div className="grid max-w-[95%] gap-2 rounded-lg border bg-card p-3">
                  <AiBadge className="w-fit" />
                  <p className="whitespace-pre-line">{t.answer.text}</p>
                  {t.answer.items && (
                    <ul className="grid gap-1.5">
                      {t.answer.items.slice(0, 12).map((it) => (
                        <li
                          key={it.title + it.detail}
                          className="flex justify-between gap-3 border-t pt-1.5"
                        >
                          <span className="font-medium">{it.title}</span>
                          <span className="text-end text-muted-foreground">
                            {it.detail}
                          </span>
                        </li>
                      ))}
                      {t.answer.items.length > 12 && (
                        <li className="text-xs text-muted-foreground">
                          and {t.answer.items.length - 12} more
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            {pending && (
              <p className="inline-flex items-center gap-2 text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Thinking…
              </p>
            )}
            <div ref={end} />
          </div>

          <form
            className="flex gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault()
              ask(question)
            }}
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about students, fees, this screen…"
              aria-label="Your question"
              maxLength={300}
            />
            <Button
              type="submit"
              size="icon"
              disabled={pending}
              aria-label="Send"
            >
              <Send />
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}
