"use client"

import { useEffect } from "react"

const QUESTION = "You have changes that are not saved. Leave without saving?"

/**
 * Asks before leaving the page while `dirty`: closing or reloading the tab,
 * and clicking a link to another page of the app.
 */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    const onClick = (e: MouseEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
      const link = (e.target as Element | null)?.closest?.("a[href]")
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank")
        return
      if (link.pathname === window.location.pathname) return
      if (window.confirm(QUESTION)) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener("beforeunload", onUnload)
    // Before the app's own link handling.
    document.addEventListener("click", onClick, true)
    return () => {
      window.removeEventListener("beforeunload", onUnload)
      document.removeEventListener("click", onClick, true)
    }
  }, [dirty])
}
