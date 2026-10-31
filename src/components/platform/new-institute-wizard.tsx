"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImageUp,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { InfoList } from "@/components/shared/info-list"
import { Stepper } from "@/components/shared/stepper"
import { moduleDefs, plans, type ModuleId, type PlanId } from "@/lib/modules"
import {
  instituteTypeLabel,
  monthlyBill,
  suggestSubdomain,
  toggleModule,
} from "@/lib/platform-rules"
import type { InstituteType, TenantBranding } from "@/lib/tenancy"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

const STEPS = [
  "Details",
  "Sub-domain & branding",
  "Plan & modules",
  "Campuses",
  "First admin",
  "Review",
]

const ROOT = "campus.studyblueocean.com"

const accents: { id: TenantBranding["accent"]; swatch: string }[] = [
  { id: "navy", swatch: "bg-navy-700" },
  { id: "ocean", swatch: "bg-ocean-500" },
  { id: "teal", swatch: "bg-teal-500" },
  { id: "emerald", swatch: "bg-emerald-500" },
  { id: "violet", swatch: "bg-violet-500" },
]

const types = Object.entries(instituteTypeLabel).map(([value, label]) => ({
  value,
  label,
}))

const planModules = (id: PlanId) => plans.find((p) => p.id === id)!.modules
const moduleName = (id: ModuleId) => moduleDefs.find((m) => m.id === id)!.name
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

type CampusDraft = { name: string; city: string }

/** Sets up a new institute: details → sub-domain → plan → campuses → admin. */
export function NewInstituteWizard({ taken }: { taken: string[] }) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState("")
  const [legalName, setLegalName] = useState("")
  const [type, setType] = useState<InstituteType>("school")
  const [city, setCity] = useState("")
  const [country, setCountry] = useState("Pakistan")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")

  const [customSub, setCustomSub] = useState<string | null>(null)
  const sub = customSub ?? suggestSubdomain(name, taken)
  const [accent, setAccent] = useState<TenantBranding["accent"]>("navy")

  const [planId, setPlanId] = useState<PlanId>("growth")
  const [students, setStudents] = useState("300")
  const [modules, setModules] = useState<ModuleId[]>(planModules("growth"))
  const [trial, setTrial] = useState(true)

  const [campuses, setCampuses] = useState<CampusDraft[]>([
    { name: "Main campus", city: "" },
  ])

  const [adminName, setAdminName] = useState("")
  const [adminEmail, setAdminEmail] = useState("")

  const subError = !/^[a-z0-9]{3,20}$/.test(sub)
    ? "3–20 lowercase letters or digits."
    : taken.includes(sub)
      ? "Already used by another institute."
      : null
  const studentCount = Number(students) || 0

  const canNext = [
    name.trim().length >= 3 && city.trim() && isEmail(email),
    !subError,
    modules.length > 0,
    campuses.length > 0 &&
      campuses.every((c) => c.name.trim() && c.city.trim()),
    adminName.trim().length >= 3 && isEmail(adminEmail),
    true,
  ][step]

  function pickPlan(id: PlanId) {
    setPlanId(id)
    setModules(planModules(id))
  }

  function updateCampus(i: number, patch: Partial<CampusDraft>) {
    setCampuses((list) =>
      list.map((c, n) => (n === i ? { ...c, ...patch } : c)),
    )
  }

  function create() {
    setSaving(true)
    setTimeout(() => {
      toast.success(`${name} created on ${sub}.${ROOT}`, {
        description: `Invite sent to ${adminEmail}. (Demo)`,
      })
      router.push("/platform/institutes")
    }, 600)
  }

  const plan = plans.find((p) => p.id === planId)!
  const addOns = modules.filter((m) => !plan.modules.includes(m))

  return (
    <>
      <Stepper steps={STEPS} current={step} />
      <Card className="gap-0 py-0">
        <CardContent className="p-5 sm:p-6">
          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ni-name">Institute name</FieldLabel>
                <Input
                  id="ni-name"
                  value={name}
                  placeholder="e.g. Green Valley School"
                  onChange={(e) => {
                    setName(e.target.value)
                    if (!legalName || legalName === name)
                      setLegalName(e.target.value)
                  }}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ni-legal">Legal name</FieldLabel>
                <Input
                  id="ni-legal"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                />
                <FieldDescription>
                  Printed on invoices and certificates.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="ni-type">Type</FieldLabel>
                <Select
                  value={type}
                  items={types}
                  onValueChange={(v) => v && setType(v as InstituteType)}
                >
                  <SelectTrigger id="ni-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {types.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  Sets the words used in menus (class, batch, course…).
                </FieldDescription>
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="ni-city">City</FieldLabel>
                  <Input
                    id="ni-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="ni-country">Country</FieldLabel>
                  <Input
                    id="ni-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="ni-email">Contact email</FieldLabel>
                <Input
                  id="ni-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ni-phone">Contact phone</FieldLabel>
                <Input
                  id="ni-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-6">
              <Field data-invalid={!!subError || undefined}>
                <FieldLabel htmlFor="ni-sub">Sub-domain</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="ni-sub"
                    value={sub}
                    className="max-w-60 font-mono"
                    aria-invalid={!!subError}
                    onChange={(e) =>
                      setCustomSub(
                        e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""),
                      )
                    }
                  />
                  <span className="truncate text-sm text-muted-foreground">
                    .{ROOT}
                  </span>
                </div>
                {subError ? (
                  <FieldError>{subError}</FieldError>
                ) : (
                  <FieldDescription>
                    Staff and students sign in at {sub}.{ROOT}
                  </FieldDescription>
                )}
              </Field>
              <Field>
                <FieldLabel>Accent colour</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {accents.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      aria-pressed={accent === a.id}
                      onClick={() => setAccent(a.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm capitalize hover:bg-accent/50",
                        accent === a.id && "border-primary ring-1 ring-primary",
                      )}
                    >
                      <span className={cn("size-4 rounded-full", a.swatch)} />
                      {a.id}
                    </button>
                  ))}
                </div>
              </Field>
              <Field>
                <FieldLabel>Logo</FieldLabel>
                <div className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  <ImageUp className="size-5" />
                  PNG or SVG, square, at least 256 px. Upload works once the
                  backend is connected — the product logo is used until then.
                </div>
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-6">
              <Field className="max-w-60">
                <FieldLabel htmlFor="ni-students">Expected students</FieldLabel>
                <Input
                  id="ni-students"
                  inputMode="numeric"
                  value={students}
                  onChange={(e) =>
                    setStudents(e.target.value.replace(/\D/g, ""))
                  }
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {plans.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={planId === p.id}
                    onClick={() => pickPlan(p.id)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-colors hover:bg-accent/50",
                      planId === p.id &&
                        "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
                    )}
                  >
                    <p className="font-semibold">{p.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatMoney(p.pricePerStudent)} per student · min{" "}
                      {formatMoney(p.minimum)}
                    </p>
                    <p className="mt-3 text-lg font-semibold tabular-nums">
                      {formatMoney(monthlyBill(p.id, studentCount))}
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}
                        / month
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.modules.length} modules
                    </p>
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={trial}
                  onCheckedChange={(v) => setTrial(v === true)}
                />
                Start with a free 28-day trial
              </label>
              <div>
                <p className="mb-2 text-sm font-medium">Modules</p>
                <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                  {moduleDefs
                    .filter((m) => m.status !== "planned")
                    .map((m) => (
                      <label
                        key={m.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={modules.includes(m.id)}
                          disabled={m.id === "core"}
                          onCheckedChange={(v) =>
                            setModules((list) =>
                              toggleModule(list, m.id, v === true),
                            )
                          }
                        />
                        {m.name}
                        {modules.includes(m.id) &&
                          !plan.modules.includes(m.id) && (
                            <span className="text-xs text-warning">add-on</span>
                          )}
                      </label>
                    ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-3">
              {campuses.map((c, i) => (
                <div key={i} className="flex flex-wrap items-end gap-3">
                  <Field className="min-w-48 flex-1">
                    <FieldLabel htmlFor={`ni-c${i}-name`}>
                      Campus name
                    </FieldLabel>
                    <Input
                      id={`ni-c${i}-name`}
                      value={c.name}
                      onChange={(e) =>
                        updateCampus(i, { name: e.target.value })
                      }
                    />
                  </Field>
                  <Field className="min-w-40 flex-1">
                    <FieldLabel htmlFor={`ni-c${i}-city`}>City</FieldLabel>
                    <Input
                      id={`ni-c${i}-city`}
                      value={c.city}
                      placeholder={city}
                      onChange={(e) =>
                        updateCampus(i, { city: e.target.value })
                      }
                    />
                  </Field>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${c.name || "campus"}`}
                    disabled={campuses.length === 1}
                    onClick={() =>
                      setCampuses((list) => list.filter((_, n) => n !== i))
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCampuses((list) => [...list, { name: "", city }])
                  }
                >
                  <Plus /> Add campus
                </Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ni-admin">Admin name</FieldLabel>
                <Input
                  id="ni-admin"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ni-admin-email">Admin email</FieldLabel>
                <Input
                  id="ni-admin-email"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
                <FieldDescription>
                  Gets an invite to set a password and turn on two-step sign-in.
                  They become the institute&apos;s Super Admin.
                </FieldDescription>
              </Field>
            </div>
          )}

          {step === 5 && (
            <InfoList
              items={[
                { label: "Institute", value: `${name} (${legalName})` },
                { label: "Type", value: instituteTypeLabel[type] },
                { label: "Location", value: `${city}, ${country}` },
                { label: "Contact", value: `${email} ${phone}` },
                { label: "Portal", value: `${sub}.${ROOT}` },
                {
                  label: "Accent",
                  value: <span className="capitalize">{accent}</span>,
                },
                {
                  label: "Plan",
                  value: `${plan.name} · ${formatMoney(monthlyBill(planId, studentCount))} / month for ${studentCount} students${trial ? " after a 28-day trial" : ""}`,
                },
                {
                  label: "Modules",
                  value: `${modules.length} on${addOns.length ? ` · add-ons: ${addOns.map(moduleName).join(", ")}` : ""}`,
                },
                {
                  label: "Campuses",
                  value: campuses
                    .map((c) => `${c.name} (${c.city})`)
                    .join(", "),
                },
                { label: "First admin", value: `${adminName} · ${adminEmail}` },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <div className="mt-4 flex justify-between gap-2">
        {step === 0 ? (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/platform/institutes" />}
          >
            Cancel
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft /> Back
          </Button>
        )}
        {step < STEPS.length - 1 ? (
          <Button disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
            Next <ArrowRight />
          </Button>
        ) : (
          <Button onClick={create} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}{" "}
            Create institute
          </Button>
        )}
      </div>
    </>
  )
}
