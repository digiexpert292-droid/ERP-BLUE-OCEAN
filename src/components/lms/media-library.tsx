"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  LayoutGrid,
  List,
  Presentation,
  Search,
  Trash2,
  Upload,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  deleteMedia,
  saveFolder,
  uploadMedia,
} from "@/server/modules/engagement/actions"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
import { EmptyState } from "@/components/shared/empty-state"
import { cn } from "@/lib/utils"

type Kind = "Video" | "PDF" | "Image" | "Audio" | "Slides"
export type MediaFolderRow = { id: string; name: string; parentId?: string }
export type MediaRow = {
  id: string
  folderId: string
  title: string
  kind: Kind
  size: string
  tags: string[]
  /** Lesson titles that use this file. */
  usedIn: string[]
  /** Stored file; opens through /api/files. */
  fileKey?: string
  /** A library file (deletable here); course materials are managed in the course. */
  managed?: boolean
}

const icons: Record<Kind, LucideIcon> = {
  Video: FileVideo,
  PDF: FileText,
  Image: FileImage,
  Audio: FileAudio,
  Slides: Presentation,
}
const ALL = "all"

/** Shared files for every course, with folders, tags and where each one is used. */
export function MediaLibrary({
  folders,
  items,
  libraryFolders = [],
}: {
  folders: MediaFolderRow[]
  items: MediaRow[]
  /** Folders that take uploads (the library's own, not course materials). */
  libraryFolders?: string[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [folderId, setFolderId] = useState(ALL)
  const [q, setQ] = useState("")
  const [tag, setTag] = useState(ALL)
  const [view, setView] = useState<"grid" | "list">("grid")
  const [openId, setOpenId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const inFolder = (f: string, item: MediaRow) =>
    item.folderId === f ||
    folders.some((x) => x.parentId === f && x.id === item.folderId)
  const shown = items.filter(
    (i) =>
      (folderId === ALL || inFolder(folderId, i)) &&
      (tag === ALL || i.tags.includes(tag)) &&
      i.title.toLowerCase().includes(q.trim().toLowerCase()),
  )
  const tags = [...new Set(items.flatMap((i) => i.tags))].sort()
  const open = items.find((i) => i.id === openId)
  const top = folders.filter((f) => !f.parentId)

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <Card className="h-fit gap-0 p-2">
        <nav aria-label="Folders" className="grid gap-0.5 text-sm">
          {[{ id: ALL, name: "All files", parentId: undefined }, ...top].map(
            (f) => (
              <div key={f.id}>
                <button
                  type="button"
                  onClick={() => setFolderId(f.id)}
                  aria-current={folderId === f.id ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start hover:bg-muted",
                    folderId === f.id &&
                      "bg-wave-100 font-medium dark:bg-wave-400/15",
                  )}
                >
                  <Folder className="size-4 text-muted-foreground" />
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {f.id === ALL
                      ? items.length
                      : items.filter((i) => inFolder(f.id, i)).length}
                  </span>
                </button>
                {folders
                  .filter((c) => c.parentId === f.id)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setFolderId(c.id)}
                      aria-current={folderId === c.id ? "true" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md py-1.5 ps-7 pe-2 text-start hover:bg-muted",
                        folderId === c.id &&
                          "bg-wave-100 font-medium dark:bg-wave-400/15",
                      )}
                    >
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {items.filter((i) => i.folderId === c.id).length}
                      </span>
                    </button>
                  ))}
              </div>
            ),
          )}
        </nav>
      </Card>

      <div className="grid content-start gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search files"
              placeholder="Search files…"
              className="ps-8"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            value={tag}
            items={[
              { value: ALL, label: "All tags" },
              ...tags.map((t) => ({ value: t, label: t })),
            ]}
            onValueChange={(v) => v && setTag(v)}
          >
            <SelectTrigger aria-label="Tag" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All tags</SelectItem>
              {tags.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon"
            aria-label={view === "grid" ? "Show as list" : "Show as grid"}
            onClick={() => setView(view === "grid" ? "list" : "grid")}
          >
            {view === "grid" ? <List /> : <LayoutGrid />}
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              const name = window.prompt(
                folderId !== ALL && libraryFolders.includes(folderId)
                  ? "New sub-folder name"
                  : "New folder name",
              )
              if (!name?.trim()) return
              const parent = folders.find((f) => f.id === folderId)
              start(async () => {
                const r = await saveFolder({
                  name,
                  parentId:
                    parent &&
                    !parent.parentId &&
                    libraryFolders.includes(parent.id)
                      ? parent.id
                      : undefined,
                })
                if (!r.ok) return void toast.error(r.error)
                toast.success(`${name.trim()} created`)
                router.refresh()
              })
            }}
          >
            <Folder /> New folder
          </Button>
          <Button
            disabled={pending}
            onClick={() => {
              if (!libraryFolders.includes(folderId))
                return void toast.error(
                  "Open one of the library's folders first (or create one).",
                )
              fileRef.current?.click()
            }}
          >
            <Upload /> Upload
          </Button>
          <input
            ref={fileRef}
            type="file"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (!f) return
              const form = new FormData()
              form.set("folderId", folderId)
              form.set("file", f)
              e.target.value = ""
              start(async () => {
                const r = await uploadMedia(form)
                if (!r.ok) return void toast.error(r.error)
                toast.success(`${r.data.title} uploaded`)
                router.refresh()
              })
            }}
          />
        </div>

        {shown.length === 0 ? (
          <EmptyState icon={Folder} title="No files here" />
        ) : view === "grid" ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((i) => {
              const Icon = icons[i.kind]
              return (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => setOpenId(i.id)}
                  className="flex items-start gap-3 rounded-xl border bg-card p-3 text-start hover:bg-accent/40"
                >
                  <Icon className="size-8 shrink-0 text-ocean-500" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {i.title}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {i.kind} · {i.size} · used in {i.usedIn.length} lesson
                      {i.usedIn.length === 1 ? "" : "s"}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <Card className="gap-0 py-0">
            <ul className="divide-y">
              {shown.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(i.id)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-start text-sm hover:bg-muted/40"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {i.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {i.kind}
                    </span>
                    <span className="w-20 text-end text-xs text-muted-foreground">
                      {i.size}
                    </span>
                    <span className="w-24 text-end text-xs text-muted-foreground">
                      {i.usedIn.length} lesson{i.usedIn.length === 1 ? "" : "s"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.title}</SheetTitle>
                <SheetDescription>
                  {open.kind} · {open.size}
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="flex flex-wrap gap-1.5">
                  {open.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-muted px-2 py-0.5 text-xs"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-medium">Used in</p>
                  {open.usedIn.length ? (
                    <ul className="grid gap-1 text-sm text-muted-foreground">
                      {open.usedIn.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Not used in any lesson.
                    </p>
                  )}
                </div>
                <div className="grid gap-2">
                  {open.fileKey && (
                    <Button
                      variant="outline"
                      className="w-fit"
                      nativeButton={false}
                      render={
                        <a
                          href={`/api/files/${open.fileKey}`}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    >
                      <FileText /> Open
                    </Button>
                  )}
                  {open.managed ? (
                    <Button
                      variant="destructive"
                      className="w-fit"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          const r = await deleteMedia({ id: open.id })
                          if (!r.ok) return void toast.error(r.error)
                          setOpenId(null)
                          toast.success(`${open.title} deleted`)
                          router.refresh()
                        })
                      }
                    >
                      <Trash2 /> Delete
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Course material — change or remove it in the course&apos;s
                      content.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
