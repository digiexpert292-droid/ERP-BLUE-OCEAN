"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CornerDownLeft, Loader2, Search } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { searchApp, type SearchGroup } from "@/lib/search/actions"
import { MIN_QUERY } from "@/lib/search-rules"
import { cn } from "@/lib/utils"

const DEBOUNCE_MS = 200

/**
 * Global search. The topbar box and Ctrl+K / ⌘K open it; results come from
 * the server, already limited to what this plan and role may see.
 */
const PLACEHOLDER = "Search students, staff, batches, invoices…"
const LABEL = "Search"

export function CommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [groups, setGroups] = useState<SearchGroup[]>([])
  const [active, setActive] = useState(0)
  const [pending, start] = useTransition()
  const list = useRef<HTMLDivElement>(null)
  const flat = groups.flatMap((g) => g.items)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    const q = query.trim()
    const timer = window.setTimeout(() => {
      if (q.length < MIN_QUERY) {
        setGroups([])
        return
      }
      start(async () => {
        setGroups(await searchApp(q))
        setActive(0)
      })
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    list.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" })
  }, [active])

  function go(href: string) {
    setOpen(false)
    setQuery("")
    setGroups([])
    router.push(href)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!flat.length) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((i) => (i + 1) % flat.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((i) => (i - 1 + flat.length) % flat.length)
    } else if (e.key === "Enter") {
      e.preventDefault()
      go(flat[active]!.href)
    }
  }

  let index = -1
  const q = query.trim()

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={LABEL}
        className="relative hidden h-9 w-56 items-center rounded-lg border bg-muted/40 ps-9 pe-14 text-start text-sm text-muted-foreground transition-colors hover:bg-muted lg:flex xl:w-80"
      >
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
        <span className="truncate">{PLACEHOLDER}</span>
        <Kbd className="absolute end-2 top-1/2 -translate-y-1/2">Ctrl K</Kbd>
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={LABEL}
        className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent lg:hidden"
      >
        <Search className="size-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[15%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">{LABEL}</DialogTitle>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={PLACEHOLDER}
              aria-label={LABEL}
              role="combobox"
              aria-expanded={flat.length > 0}
              aria-controls="search-results"
              aria-activedescendant={
                flat.length ? `search-${active}` : undefined
              }
              maxLength={80}
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {pending && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
          </div>
          <div
            ref={list}
            id="search-results"
            role="listbox"
            aria-label="Results"
            className="max-h-96 overflow-y-auto p-2"
          >
            {q.length < MIN_QUERY ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                Type at least {MIN_QUERY} letters to search pages, students,
                staff, batches and invoices.
              </p>
            ) : !groups.length && !pending ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                No results for “{q}”.
              </p>
            ) : (
              groups.map((g) => (
                <div key={g.kind} role="group" aria-label={g.kind}>
                  <p className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                    {g.kind}
                  </p>
                  {g.items.map((item) => {
                    index += 1
                    const i = index
                    return (
                      <div
                        key={item.kind + item.id}
                        id={`search-${i}`}
                        data-index={i}
                        role="option"
                        aria-selected={i === active}
                        onMouseMove={() => setActive(i)}
                        onClick={() => go(item.href)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm",
                          i === active && "bg-accent",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {item.title}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.detail}
                          </span>
                        </span>
                        {i === active && (
                          <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
