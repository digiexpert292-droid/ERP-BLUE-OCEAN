"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Bookmark, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { deleteNote, saveNote } from "@/server/modules/lms/actions"

export type LessonNote = { id: string; body: string; at?: string }

/** A learner's own notes on a lesson; only they can see them. */
export function LessonNotes({
  lessonId,
  notes,
  disabled = false,
}: {
  lessonId: string
  notes: LessonNote[]
  /** Locked lessons take no notes yet. */
  disabled?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [text, setText] = useState("")

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      const result = await action()
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="grid gap-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          const body = text.trim()
          run(async () => {
            const result = await saveNote({ lessonId, body })
            if (result.ok) setText("")
            return result
          })
        }}
      >
        <Input
          aria-label="New note"
          placeholder="Write a note…"
          value={text}
          maxLength={2000}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" disabled={!text.trim() || pending || disabled}>
          <Bookmark /> Save
        </Button>
      </form>
      {notes.length ? (
        <ul className="grid gap-2">
          {notes.map((n) => (
            <li
              key={n.id}
              className="flex items-start gap-2 rounded-lg border p-2.5 text-sm"
            >
              {n.at && (
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                  {n.at}
                </span>
              )}
              <span className="min-w-0 flex-1 whitespace-pre-line">
                {n.body}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete note"
                disabled={pending}
                onClick={() => run(() => deleteNote({ id: n.id }))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No notes yet. Notes are private to you.
        </p>
      )}
    </div>
  )
}
