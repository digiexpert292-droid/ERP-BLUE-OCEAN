"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { useOptionalTenant } from "@/components/layout/tenant-provider"
import { loadAiState, setAiFeature } from "@/lib/ai/actions"
import {
  canRun,
  creditMeter,
  type AiFeature,
  type AiState,
} from "@/lib/ai/rules"

// AI add-on state for the current institute, read from the server after the
// page loads: whether the AI key is set, credits used this month and the
// features switched off. The server checks everything again on each call.

type Ai = {
  state: AiState & { ready: boolean }
  meter: ReturnType<typeof creditMeter>
  /** Shown at all: the module is on and the feature isn't switched off. */
  visible: (f: AiFeature) => boolean
  /** Why the feature can't run now, or null. */
  blocked: (f: AiFeature) => string | null
  /** Records credits the server just took. */
  spend: (cost: number) => void
  toggle: (f: AiFeature, on: boolean) => Promise<string | null>
}

const AiContext = createContext<Ai | null>(null)

export function AiProvider({ children }: { children: React.ReactNode }) {
  const tenant = useOptionalTenant()
  const [state, setState] = useState<AiState & { ready: boolean }>({
    ready: false,
    moduleOn: !!tenant?.modules.includes("ai"),
    used: 0,
    limit: tenant?.aiCredits ?? 0,
    off: [],
  })

  useEffect(() => {
    let live = true
    loadAiState()
      .then((s) => {
        if (live && s) setState(s)
      })
      .catch(() => {
        // Signed out or offline: AI stays off.
      })
    return () => {
      live = false
    }
  }, [])

  const value: Ai = {
    state,
    meter: creditMeter(state.used, state.limit),
    visible: (f) => state.moduleOn && !state.off.includes(f),
    blocked: (f) => (state.ready ? canRun(state, f) : "AI is off"),
    spend: (cost) => setState((s) => ({ ...s, used: s.used + cost })),
    toggle: async (f, on) => {
      const res = await setAiFeature(f, on)
      if (!res.ok) return res.error
      setState((s) => ({ ...s, off: res.data.off }))
      return null
    },
  }

  return <AiContext value={value}>{children}</AiContext>
}

export function useAi(): Ai {
  const ai = useContext(AiContext)
  if (!ai) throw new Error("useAi() used outside AiProvider")
  return ai
}

/** Null outside an institute (platform console, public pages). */
export function useOptionalAi(): Ai | null {
  return useContext(AiContext)
}
