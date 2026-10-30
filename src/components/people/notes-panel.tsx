"use client"

import { useState } from "react"
import { MessageSquarePlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export type Note = { author: string; date: string; text: string }

/** Internal notes on a record; new notes stay in the page until the API exists. */
export function NotesPanel({ initial }: { initial: Note[] }) {
  const [notes, setNotes] = useState(initial)
  const [text, setText] = useState("")

  function add() {
    if (!text.trim()) return
    setNotes((n) => [
      { author: "You", date: "Just now", text: text.trim() },
      ...n,
    ])
    setText("")
    toast.success("Note added")
  }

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
          disabled={!text.trim()}
        >
          <MessageSquarePlus /> Add note
        </Button>
      </div>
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
