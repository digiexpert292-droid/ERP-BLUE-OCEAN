"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Link2, Unlink } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import { guardianRelations } from "@/lib/validators/people"
import {
  linkGuardian,
  unlinkGuardian,
} from "@/server/modules/guardians/actions"
import type { StudentProfile } from "@/server/modules/students/profile"

type GuardianView = StudentProfile["guardians"][number]
type Item = { value: string; label: string }

const relationItems: Item[] = guardianRelations.map((r) => ({
  value: r,
  label: r,
}))

function Choice({
  id,
  label,
  value,
  items,
  placeholder,
  onChange,
}: {
  id: string
  label: string
  value: string
  items: Item[]
  placeholder?: string
  onChange: (v: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value || null}
        items={items}
        onValueChange={(v) => v != null && onChange(v)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

/** Student › Guardians: linked guardians, unlink, and link a parent already on file. */
export function StudentGuardians({
  studentId,
  guardians,
  choices,
}: {
  studentId: string
  guardians: GuardianView[]
  choices: { id: string; name: string; phone: string }[]
}) {
  const router = useRouter()
  const [busy, startBusy] = useTransition()
  const linked = new Set(guardians.map((g) => g.id))
  const items = choices
    .filter((c) => !linked.has(c.id))
    .map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))
  const link = useSaveDialog(
    (v) => linkGuardian({ ...v, studentId }),
    { guardianId: "", relation: "Father" },
    "Guardian linked",
  )

  const unlink = (g: GuardianView) =>
    startBusy(async () => {
      const result = await unlinkGuardian({ guardianId: g.id, studentId })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${g.name} unlinked`)
      router.refresh()
    })

  return (
    <Card>
      <CardContent className="grid gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionTitle
            title="Guardians"
            description="Receive attendance and fee alerts. Parent logins are managed on the Parents page."
          />
          <Button
            variant="outline"
            size="sm"
            disabled={!items.length}
            title={
              items.length
                ? undefined
                : "Add the parent on the Parents page first"
            }
            onClick={() => link.setOpen(true)}
          >
            <Link2 /> Link guardian
          </Button>
        </div>
        {guardians.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No guardian linked yet.
          </p>
        )}
        {guardians.map((g) => (
          <div key={g.id} className="flex flex-wrap items-start gap-4">
            <InfoList
              columns={3}
              items={[
                { label: "Name", value: g.name },
                { label: "Relation", value: g.relation },
                { label: "Phone", value: g.phone },
                { label: "Email", value: g.email || "—" },
                {
                  label: "Parent login",
                  value: (
                    <StatusBadge
                      status={g.portalAccess ? "View only" : "Off"}
                      tone={g.portalAccess ? "success" : "neutral"}
                    />
                  ),
                },
              ]}
            />
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto text-destructive"
              disabled={busy}
              onClick={() => unlink(g)}
            >
              <Unlink /> Unlink
            </Button>
          </div>
        ))}
      </CardContent>

      <Dialog open={link.open} onOpenChange={link.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link guardian</DialogTitle>
            <DialogDescription>
              Choose a parent already on file, e.g. a sibling&apos;s.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <Choice
              id="sg-guardian"
              label="Guardian"
              value={link.values.guardianId ?? ""}
              items={items}
              placeholder="Select a guardian"
              onChange={(guardianId) =>
                link.setValues({ ...link.values, guardianId })
              }
            />
            <Choice
              id="sg-relation"
              label="Relation"
              value={link.values.relation ?? "Father"}
              items={relationItems}
              onChange={(relation) =>
                link.setValues({ ...link.values, relation })
              }
            />
          </div>
          {link.error("guardianId")}
          {link.error("studentId")}
          <DialogFooter>
            <Button variant="outline" onClick={() => link.setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!link.values.guardianId || link.saving}
              onClick={link.submit}
            >
              {link.saving ? "Saving…" : "Link guardian"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
