"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function VerifyForm({ initial = "" }: { initial?: string }) {
  const router = useRouter()
  const [value, setValue] = useState(initial)
  const clean = value.trim().toUpperCase()
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (clean) router.push(`/verify/${encodeURIComponent(clean)}`)
      }}
    >
      <Input
        aria-label="Certificate number"
        placeholder="e.g. BOIQ-2025-00311"
        className="font-mono"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button type="submit" disabled={!clean}>
        <Search /> Check
      </Button>
    </form>
  )
}
