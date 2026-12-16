"use client"

import { useRef, useState, useTransition } from "react"
import Image from "next/image"
import { ImageUp, RotateCcw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { SectionTitle } from "@/components/shared/info-list"
import { SaveBar, TextField } from "@/components/settings/settings-forms"
import { brandAccents } from "@/lib/settings-rules"
import type { TenantBranding } from "@/lib/tenancy"
import { cn } from "@/lib/utils"
import { saveBranding, saveLogo } from "@/server/modules/settings/actions"

export type BrandingValues = {
  displayName: string
  wordmark: string
  tagline: string
  subline: string
  legalName: string
  accent: TenantBranding["accent"]
  logo: string
  address: string
}

/** How the institute looks in the sidebar and on printed documents. */
export function BrandingPreview({ value }: { value: BrandingValues }) {
  const swatch = brandAccents.find((a) => a.id === value.accent)?.swatch
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="overflow-hidden rounded-xl border">
        <div className="flex items-center gap-3 bg-sidebar p-3">
          <Image
            src={value.logo}
            unoptimized
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-md bg-white object-contain p-0.5"
          />
          <div className="grid leading-tight">
            <span className="font-display text-sm font-bold tracking-wide text-white">
              {value.wordmark || "WORDMARK"}
            </span>
            <span className="text-[10px] font-medium tracking-[0.2em] text-wave-400 uppercase">
              Admin portal
            </span>
          </div>
        </div>
        <div className={cn("h-1", swatch)} />
      </div>
      <div className="rounded-xl border bg-white p-4 text-navy-950">
        <div className="flex items-center gap-3 border-b pb-3">
          <Image
            src={value.logo}
            unoptimized
            alt=""
            width={40}
            height={40}
            className="size-10 object-contain"
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display font-bold">
              {value.legalName || value.displayName}
            </p>
            <p className="truncate text-xs text-slate-500">{value.subline}</p>
            <p className="truncate text-[11px] text-slate-500">
              {value.address}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Fee receipt
        </p>
      </div>
    </div>
  )
}

export function AccentPicker({
  value,
  onChange,
}: {
  value: TenantBranding["accent"]
  onChange: (accent: TenantBranding["accent"]) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {brandAccents.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-pressed={value === a.id}
          onClick={() => onChange(a.id)}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm capitalize hover:bg-accent/50",
            value === a.id && "border-primary ring-1 ring-primary",
          )}
        >
          <span className={cn("size-4 rounded-full", a.swatch)} />
          {a.id}
        </button>
      ))}
    </div>
  )
}

/** Upload or remove the logo; it saves at once, apart from the other fields. */
function LogoField({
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

export function BrandingForm({ initial }: { initial: BrandingValues }) {
  const [d, setD] = useState(initial)
  const [pending, startSaving] = useTransition()
  const set = (k: keyof BrandingValues) => (v: string) => setD({ ...d, [k]: v })

  const save = () =>
    startSaving(async () => {
      // The logo saves on its own (LogoField).
      const result = await saveBranding({
        displayName: d.displayName,
        legalName: d.legalName,
        wordmark: d.wordmark,
        tagline: d.tagline,
        subline: d.subline,
        accent: d.accent,
        address: d.address,
      })
      if (result.ok) {
        toast.success("Branding saved", {
          description: "The new details show across the portal.",
        })
        return
      }
      const firstFieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
      toast.error(firstFieldError ?? result.error)
    })
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid min-w-0 content-start gap-6">
        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle
              title="Names"
              description="Used in the portal, emails and printed documents."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="b-name"
                label="Display name"
                value={d.displayName}
                onChange={set("displayName")}
              />
              <TextField
                id="b-legal"
                label="Legal name"
                value={d.legalName}
                onChange={set("legalName")}
                hint="On receipts, transcripts and certificates."
              />
              <TextField
                id="b-word"
                label="Wordmark"
                value={d.wordmark}
                onChange={(v) => set("wordmark")(v.toUpperCase())}
                hint="Short name in capitals, shown next to the logo."
              />
              <TextField
                id="b-tag"
                label="Tagline"
                value={d.tagline}
                onChange={set("tagline")}
              />
              <div className="sm:col-span-2">
                <TextField
                  id="b-sub"
                  label="Document line"
                  value={d.subline}
                  onChange={set("subline")}
                  hint="Second line under the name on printed documents."
                />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle
              title="Logo & colour"
              description="The layout and colours of the product stay the same; the accent marks your institute."
            />
            <Field>
              <FieldLabel>Logo</FieldLabel>
              <LogoField
                logo={d.logo}
                onChange={(logo) => setD({ ...d, logo })}
              />
            </Field>
            <Field>
              <FieldLabel>Accent colour</FieldLabel>
              <AccentPicker
                value={d.accent}
                onChange={(accent) => setD({ ...d, accent })}
              />
            </Field>
          </CardContent>
        </Card>
        <div className="flex justify-between gap-2">
          <Button
            variant="outline"
            onClick={() => setD({ ...initial, logo: d.logo })}
          >
            <RotateCcw /> Reset
          </Button>
          <SaveBar onSave={save} pending={pending} />
        </div>
      </div>
      <div className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 text-sm font-medium">Preview</p>
        <BrandingPreview value={d} />
      </div>
    </div>
  )
}
