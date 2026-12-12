"use client"

import { useState } from "react"
import { CheckCircle2, EyeOff, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/shared/status-badge"
import { cn } from "@/lib/utils"

export type ThreadPost = {
  id: string
  authorName: string
  role: "Student" | "Trainer"
  body: string
  at: string
  hidden?: boolean
}

/** Text with @mentions (one or two capitalised words after @) shown in bold. */
function WithMentions({ text }: { text: string }) {
  const parts = text.split(/(@[A-Z][\w'-]*(?: [A-Z][\w'-]*)?)/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("@") ? (
          <span
            key={i}
            className="font-semibold text-ocean-500 dark:text-wave-400"
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

/** One discussion thread: posts, reply box, and moderation for staff. */
export function ThreadView({
  posts,
  acceptedPostId,
  canModerate,
  onReply,
  onAccept,
  onHidePost,
}: {
  posts: ThreadPost[]
  acceptedPostId?: string
  canModerate: boolean
  onReply: (body: string) => void
  onAccept: (postId: string) => void
  onHidePost: (postId: string) => void
}) {
  const [text, setText] = useState("")
  const visible = canModerate ? posts : posts.filter((p) => !p.hidden)
  return (
    <div className="grid gap-3">
      <ol className="grid gap-3">
        {visible.map((p, i) => {
          const accepted = p.id === acceptedPostId
          return (
            <li
              key={p.id}
              className={cn(
                "rounded-xl border p-3 text-sm",
                accepted && "border-success/50 bg-success/5",
                p.hidden && "opacity-60",
              )}
            >
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {p.authorName}
                </span>
                {p.role === "Trainer" && (
                  <StatusBadge status="Trainer" tone="info" />
                )}
                {accepted && <StatusBadge status="Answer" tone="success" />}
                {p.hidden && <StatusBadge status="Hidden" tone="neutral" />}
                <span className="ms-auto">{p.at}</span>
              </div>
              <p className="leading-relaxed">
                <WithMentions text={p.body} />
              </p>
              {canModerate && i > 0 && (
                <div className="mt-2 flex gap-1">
                  {!accepted && !p.hidden && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onAccept(p.id)}
                    >
                      <CheckCircle2 /> Mark as answer
                    </Button>
                  )}
                  {!p.hidden && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onHidePost(p.id)}
                    >
                      <EyeOff /> Hide
                    </Button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <div className="grid gap-2">
        <Textarea
          aria-label="Your reply"
          rows={3}
          placeholder="Write a reply… use @Name to mention someone"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          className="w-fit"
          disabled={text.trim().length < 2}
          onClick={() => {
            onReply(text.trim())
            setText("")
          }}
        >
          <Send /> Reply
        </Button>
      </div>
    </div>
  )
}
