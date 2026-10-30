"use client"

import { useState } from "react"
import { ArrowLeft, MessageSquarePlus, Search, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { EmptyState } from "@/components/shared/empty-state"
import type { Thread } from "@/lib/mock/communication"
import { initials } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export type Contact = { name: string; role: string }

const stamp = (at: string) =>
  at.slice(0, 10) === TODAY
    ? at.slice(11)
    : `${formatDate(at.slice(0, 10), { day: "numeric", month: "short" })} ${at.slice(11)}`

/** Direct messages between staff, trainers, students and parents (where permissions allow). */
export function MessagesInbox({
  initial,
  contacts,
}: {
  initial: Thread[]
  contacts: Contact[]
}) {
  const [threads, setThreads] = useState(initial)
  const [openId, setOpenId] = useState<string | null>(initial[0]?.id ?? null)
  const [query, setQuery] = useState("")
  const [draft, setDraft] = useState("")
  const [composing, setComposing] = useState(false)
  const [to, setTo] = useState<string | null>(null)
  const [subject, setSubject] = useState("")
  const [first, setFirst] = useState("")

  const current = threads.find((t) => t.id === openId)
  const shown = threads.filter((t) =>
    `${t.with} ${t.subject}`.toLowerCase().includes(query.toLowerCase()),
  )

  function open(id: string) {
    setOpenId(id)
    setThreads((all) => all.map((t) => (t.id === id ? { ...t, unread: 0 } : t)))
  }

  function send() {
    if (!current || !draft.trim()) return
    const msg = {
      from: "me",
      body: draft.trim(),
      at: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
    }
    setThreads((all) =>
      all.map((t) =>
        t.id === current.id ? { ...t, messages: [...t.messages, msg] } : t,
      ),
    )
    setDraft("")
  }

  function startThread() {
    const contact = contacts.find((c) => c.name === to)!
    const id = `th-new-${threads.length}`
    setThreads((all) => [
      {
        id,
        with: contact.name,
        withRole: contact.role,
        subject: subject.trim(),
        unread: 0,
        messages: [
          {
            from: "me",
            body: first.trim(),
            at: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
          },
        ],
      },
      ...all,
    ])
    setOpenId(id)
    setComposing(false)
    setSubject("")
    setFirst("")
    setTo(null)
    toast.success(`Message sent to ${contact.name}`)
  }

  return (
    <>
      <Card className="grid min-h-[560px] gap-0 overflow-hidden p-0 md:grid-cols-[300px_1fr]">
        <aside
          className={cn("flex flex-col border-r", current && "hidden md:flex")}
        >
          <div className="flex gap-2 border-b p-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="pl-8"
                aria-label="Search messages"
              />
            </div>
            <Button
              size="icon"
              variant="outline"
              aria-label="New message"
              onClick={() => setComposing(true)}
            >
              <MessageSquarePlus />
            </Button>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {shown.map((t) => {
              const last = t.messages.at(-1)!
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => open(t.id)}
                    className={cn(
                      "flex w-full gap-3 border-b px-3 py-3 text-left hover:bg-muted/50",
                      t.id === openId && "bg-wave-50 dark:bg-wave-400/10",
                    )}
                  >
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-wave-100 text-xs font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                        {initials(t.with)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-sm",
                            t.unread ? "font-semibold" : "font-medium",
                          )}
                        >
                          {t.with}
                        </p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {stamp(last.at)}
                        </span>
                      </div>
                      <p className="truncate text-xs font-medium">
                        {t.subject}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {last.from === "me" ? "You: " : ""}
                        {last.body}
                      </p>
                    </div>
                    {t.unread > 0 && (
                      <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-ocean-500 text-[10px] font-semibold text-white">
                        {t.unread}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        <section
          className={cn("flex min-w-0 flex-col", !current && "hidden md:flex")}
        >
          {current ? (
            <>
              <header className="flex items-center gap-3 border-b px-4 py-3">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="md:hidden"
                  aria-label="Back"
                  onClick={() => setOpenId(null)}
                >
                  <ArrowLeft />
                </Button>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{current.with}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {current.withRole} · {current.subject}
                  </p>
                </div>
              </header>
              <ol className="flex flex-1 flex-col gap-3 overflow-y-auto bg-muted/30 p-4">
                {current.messages.map((m, i) => {
                  const mine = m.from === "me"
                  return (
                    <li
                      key={i}
                      className={cn(
                        "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm",
                        mine
                          ? "self-end rounded-br-md bg-navy-700 text-white dark:bg-wave-400 dark:text-navy-950"
                          : "self-start rounded-bl-md bg-card ring-1 ring-border",
                      )}
                    >
                      <p className="whitespace-pre-wrap">{m.body}</p>
                      <p
                        className={cn(
                          "mt-1 text-right text-[10px]",
                          mine
                            ? "text-white/70 dark:text-navy-950/70"
                            : "text-muted-foreground",
                        )}
                      >
                        {stamp(m.at)}
                      </p>
                    </li>
                  )
                })}
              </ol>
              <form
                className="flex items-end gap-2 border-t p-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  send()
                }}
              >
                <Textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      send()
                    }
                  }}
                  placeholder="Write a message — Enter to send, Shift+Enter for a new line"
                  aria-label="Message"
                  className="min-h-10 resize-none"
                />
                <Button
                  type="submit"
                  size="icon"
                  aria-label="Send"
                  disabled={!draft.trim()}
                >
                  <Send />
                </Button>
              </form>
            </>
          ) : (
            <EmptyState
              className="m-6 flex-1"
              title="Pick a conversation"
              description="Or start a new one."
            />
          )}
        </section>
      </Card>

      <Dialog open={composing} onOpenChange={setComposing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New message</DialogTitle>
            <DialogDescription>
              Only people you are allowed to message are listed.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="msg-to">To</FieldLabel>
              <Select
                value={to}
                items={contacts.map((c) => ({
                  value: c.name,
                  label: `${c.name} · ${c.role}`,
                }))}
                onValueChange={setTo}
              >
                <SelectTrigger id="msg-to" className="w-full">
                  <SelectValue placeholder="Choose a person" />
                </SelectTrigger>
                <SelectContent>
                  {contacts.map((c) => (
                    <SelectItem key={c.name} value={c.name}>
                      {c.name} · {c.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="msg-sub">Subject</FieldLabel>
              <Input
                id="msg-sub"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="msg-body">Message</FieldLabel>
              <Textarea
                id="msg-body"
                rows={4}
                value={first}
                onChange={(e) => setFirst(e.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComposing(false)}>
              Cancel
            </Button>
            <Button
              disabled={!to || subject.trim().length < 2 || !first.trim()}
              onClick={startThread}
            >
              <Send /> Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
