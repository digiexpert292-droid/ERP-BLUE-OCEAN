"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { EyeOff, MessagesSquare, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { ThreadView, type ThreadPost } from "@/components/lms/thread-view"
import { threadStatus, type ThreadStatus } from "@/lib/engagement-rules"
import {
  acceptAnswer,
  reply,
  setHidden,
  startThread,
} from "@/server/modules/engagement/actions"

export type BoardThread = {
  id: string
  forumId: string
  title: string
  authorName: string
  at: string
  hidden: boolean
  acceptedPostId?: string
  posts: ThreadPost[]
}

const tone: Record<ThreadStatus, StatusTone> = {
  Open: "info",
  Answered: "success",
  Hidden: "neutral",
}
const ALL = "all"

/**
 * Course forums. Staff (`canModerate`) see hidden threads, mark answers and
 * hide posts; students see only what is visible.
 */
export function DiscussionBoard({
  forums,
  threads,
  canModerate,
}: {
  forums: { id: string; title: string }[]
  threads: BoardThread[]
  me?: string
  myRole?: "Student" | "Trainer"
  canModerate: boolean
}) {
  const router = useRouter()
  const [, start] = useTransition()
  const [forumId, setForumId] = useState(ALL)
  const [openId, setOpenId] = useState<string | null>(null)
  const shown = threads.filter(
    (t) =>
      (forumId === ALL || t.forumId === forumId) && (canModerate || !t.hidden),
  )
  const open = threads.find((t) => t.id === openId)
  const items = [
    { value: ALL, label: "All forums" },
    ...forums.map((f) => ({ value: f.id, label: f.title })),
  ]
  /** Runs an action, shows its error or success, then reloads the board. */
  const run = (
    action: () => Promise<{ ok: boolean; error?: string }>,
    done?: string,
  ) =>
    start(async () => {
      const r = await action()
      if (!r.ok) return void toast.error(r.error)
      if (done) toast.success(done)
      router.refresh()
    })

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={forumId}
          items={items}
          onValueChange={(v) => v && setForumId(v)}
        >
          <SelectTrigger aria-label="Forum" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ms-auto">
          <NewThreadDialog
            forums={forums}
            onCreate={(courseId, title, body) =>
              run(
                () => startThread({ courseId, title, body }),
                "Question posted",
              )
            }
          />
        </div>
      </div>

      {shown.length ? (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {shown.map((t) => {
              const status = threadStatus(t)
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(t.id)}
                    className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-start hover:bg-muted/40"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{t.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {forums.find((f) => f.id === t.forumId)?.title} ·{" "}
                        {t.authorName} · {t.at}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t.posts.length - 1} repl
                      {t.posts.length === 2 ? "y" : "ies"}
                    </span>
                    <StatusBadge status={status} tone={tone[status]} />
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      ) : (
        <EmptyState
          icon={MessagesSquare}
          title="No discussions yet"
          description="Ask the first question — your trainer and classmates can answer."
        />
      )}

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.title}</SheetTitle>
                <SheetDescription>
                  {forums.find((f) => f.id === open.forumId)?.title}
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-3 px-4 pb-4">
                {canModerate && !open.hidden && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    onClick={() =>
                      run(
                        () => setHidden({ threadId: open.id, hidden: true }),
                        "Thread hidden from students",
                      )
                    }
                  >
                    <EyeOff /> Hide thread
                  </Button>
                )}
                <ThreadView
                  posts={open.posts}
                  acceptedPostId={open.acceptedPostId}
                  canModerate={canModerate}
                  onReply={(body) =>
                    run(() => reply({ threadId: open.id, body }))
                  }
                  onAccept={(postId) =>
                    run(
                      () => acceptAnswer({ threadId: open.id, postId }),
                      "Marked as the answer",
                    )
                  }
                  onHidePost={(postId) =>
                    run(() =>
                      setHidden({ threadId: open.id, postId, hidden: true }),
                    )
                  }
                />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function NewThreadDialog({
  forums,
  onCreate,
}: {
  forums: { id: string; title: string }[]
  onCreate: (forumId: string, title: string, body: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [forumId, setForumId] = useState(forums[0]?.id ?? "")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const titleShort = title.trim().length < 5
  const bodyShort = body.trim().length < 5
  const valid = !!forumId && !titleShort && !bodyShort
  // Each course has a forum: without courses there is nowhere to post.
  if (!forums.length)
    return (
      <Button disabled title="Add a course first; each course has a forum.">
        <Plus /> New question
      </Button>
    )
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus /> New question
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ask a question</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <FieldLabel htmlFor="nt-forum">Forum</FieldLabel>
            <Select
              value={forumId}
              items={forums.map((f) => ({ value: f.id, label: f.title }))}
              onValueChange={(v) => v && setForumId(v)}
            >
              <SelectTrigger id="nt-forum" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {forums.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="nt-title">Title</FieldLabel>
            <Input
              id="nt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <FieldDescription>At least 5 characters.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="nt-body">Details</FieldLabel>
            <Textarea
              id="nt-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <FieldDescription>At least 5 characters.</FieldDescription>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              onCreate(forumId, title.trim(), body.trim())
              setOpen(false)
              setTitle("")
              setBody("")
            }}
          >
            Post question
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
