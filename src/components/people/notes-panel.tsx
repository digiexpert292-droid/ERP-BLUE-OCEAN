"use client"

import { useState, useTransition } from "react"
import { MessageSquarePlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export type Note = { author: string; date: string; text: string }

/** Internal staff notes on a record; `save` stores a note on the server. */
export function NotesPanel({
  initial,
  save,
}: {
  initial: Note[]
  save: (
    text: string,
  ) => Promise<{ ok: true; data: Note } | { ok: false; error: string }>
}) {
  const [notes, setNotes] = useState(initial)
  const [text, setText] = useState("")
  const [saving, startSaving] = useTransition()

  const add = () =>
    startSaving(async () => {
      const body = text.trim()
      if (!body) return
      const result = await save(body)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setNotes((n) => [result.data, ...n])
      setText("")
      toast.success("Note added")
    })

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add an internal note (only staff can see notes)"
          aria-label="New note"
        />
        <Button
          className="justify-self-end"
          onClick={add}
          disabled={!text.trim() || saving}
        >
          <MessageSquarePlus /> Add note
        </Button>
      </div>
      {notes.length === 0 && (
        <p className="text-sm text-muted-foreground">No notes yet.</p>
      )}
      <ul className="grid gap-3">
        {notes.map((n, i) => (
          <li key={i} className="rounded-lg border bg-muted/30 p-3">
            <p className="text-sm">{n.text}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {n.author} · {n.date}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
