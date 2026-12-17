"use client"

import { useRef, useTransition } from "react"
import Image from "next/image"
import { ImageUp, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { saveLogo } from "@/server/modules/settings/actions"

/** Upload or remove the logo; it saves at once, apart from the other fields. */
export function LogoField({
  logo,
  onChange,
}: {
  logo: string
  onChange: (logo: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, startSaving] = useTransition()
  const custom = logo.startsWith("/api/brand/")

  const send = (file: File | null) =>
    startSaving(async () => {
      const form = new FormData()
      if (file) form.set("file", file)
      const result = await saveLogo(form)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      onChange(result.data.logo)
      toast.success(file ? "Logo uploaded" : "Default logo back in place")
    })

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed p-4">
      <Image
        src={logo}
        unoptimized
        alt="Current logo"
        width={56}
        height={56}
        className="size-14 rounded-lg border bg-white object-contain p-1"
      />
      <div className="min-w-0 flex-1 text-sm text-muted-foreground">
        PNG, JPG or WebP, square, at least 256 px, up to 1 MB. Shows in the
        sidebar, sign-in page and printed documents.
      </div>
      <div className="flex gap-2">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label="Choose a logo"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) send(file)
          }}
        />
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => input.current?.click()}
        >
          <ImageUp /> {pending ? "Saving…" : "Upload logo"}
        </Button>
        {custom && (
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => send(null)}
            aria-label="Remove logo"
          >
            <Trash2 />
          </Button>
        )}
      </div>
    </div>
  )
}
