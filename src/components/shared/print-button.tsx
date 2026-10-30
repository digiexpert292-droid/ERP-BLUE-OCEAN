"use client"

import { Printer } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Prints one element by marking it as the print area for the length of the print. */
export function PrintButton({
  targetId,
  label = "Print",
}: {
  targetId: string
  label?: string
}) {
  return (
    <Button
      variant="outline"
      onClick={() => {
        const el = document.getElementById(targetId)
        el?.classList.add("print-area")
        window.print()
        el?.classList.remove("print-area")
      }}
    >
      <Printer /> {label}
    </Button>
  )
}
