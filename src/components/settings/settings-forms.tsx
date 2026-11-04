"use client"

import { useState } from "react"
import {
  DatabaseBackup,
  Download,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatDate } from "@/lib/time"

export function SaveBar({
  label = "Save changes",
  onSave,
}: {
  label?: string
  onSave?: () => void
}) {
  return (
    <div className="flex justify-end">
      <Button
        onClick={() => {
          onSave?.()
          toast.success("Settings saved", {
            description:
              "Changes apply right away and are kept in the audit log. (Demo)",
          })
        }}
      >
        <Save /> {label}
      </Button>
    </div>
  )
}

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  type = "text",
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  hint?: string
  type?: string
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

// ---------- Institute ----------

export type InstituteSettings = {
  name: string
  legalName: string
  address: string
  phone: string
  email: string
  website: string
  portal: string
  timeZone: string
  studentIdPrefix: string
  attendanceLimit: string
  idleMinutes: string
  staff2fa: boolean
}

const zones = [
  { value: "Asia/Karachi", label: "Pakistan (PKT)" },
  { value: "Asia/Riyadh", label: "Saudi Arabia (AST)" },
  { value: "Europe/Madrid", label: "Spain (CET)" },
  { value: "Europe/Lisbon", label: "Portugal (WET)" },
]

export function InstituteForm({ initial }: { initial: InstituteSettings }) {
  const [d, setD] = useState(initial)
  const set = (k: keyof InstituteSettings) => (v: string) =>
    setD({ ...d, [k]: v })
  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle
            title="Institute"
            description="Shown on receipts, transcripts and certificates."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="s-name"
              label="Display name"
              value={d.name}
              onChange={set("name")}
            />
            <TextField
              id="s-legal"
              label="Legal name"
              value={d.legalName}
              onChange={set("legalName")}
            />
            <div className="sm:col-span-2">
              <TextField
                id="s-addr"
                label="Address"
                value={d.address}
                onChange={set("address")}
              />
            </div>
            <TextField
              id="s-phone"
              label="Phone"
              value={d.phone}
              onChange={set("phone")}
            />
            <TextField
              id="s-email"
              label="Email"
              type="email"
              value={d.email}
              onChange={set("email")}
            />
            <TextField
              id="s-web"
              label="Website"
              value={d.website}
              onChange={set("website")}
            />
            <TextField
              id="s-portal"
              label="Portal address"
              value={d.portal}
              onChange={set("portal")}
              hint="Used in QR codes on certificates."
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle title="Rules" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="s-tz">Campus time zone</FieldLabel>
              <Select
                value={d.timeZone}
                items={zones}
                onValueChange={(v) => v && setD({ ...d, timeZone: v })}
              >
                <SelectTrigger id="s-tz" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {zones.map((z) => (
                    <SelectItem key={z.value} value={z.value}>
                      {z.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>
                Class times are stored in this zone.
              </FieldDescription>
            </Field>
            <TextField
              id="s-prefix"
              label="Student ID prefix"
              value={d.studentIdPrefix}
              onChange={set("studentIdPrefix")}
              hint={`Next ID: ${d.studentIdPrefix}2432`}
            />
            <TextField
              id="s-att"
              label="Attendance warning below (%)"
              value={d.attendanceLimit}
              onChange={(v) =>
                setD({
                  ...d,
                  attendanceLimit: v.replace(/\D/g, "").slice(0, 3),
                })
              }
              hint="Students and guardians are alerted."
            />
            <TextField
              id="s-idle"
              label="Sign out after idle (minutes)"
              value={d.idleMinutes}
              onChange={(v) =>
                setD({ ...d, idleMinutes: v.replace(/\D/g, "").slice(0, 3) })
              }
            />
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
            <span>
              <span className="block font-medium">
                2-step sign-in for staff
              </span>
              <span className="block text-xs text-muted-foreground">
                A 6-digit code is required after the password.
              </span>
            </span>
            <Switch
              checked={d.staff2fa}
              onCheckedChange={(c) => setD({ ...d, staff2fa: c })}
            />
          </label>
        </CardContent>
      </Card>
      <SaveBar />
    </div>
  )
}

// ---------- Academic year ----------

export type YearRow = {
  name: string
  start: string
  end: string
  status: string
}
export type HolidayRow = { date: string; name: string }

export function AcademicYearForm({
  intakes,
  initialHolidays,
}: {
  intakes: YearRow[]
  initialHolidays: HolidayRow[]
}) {
  const [holidays, setHolidays] = useState(initialHolidays)
  const [h, setH] = useState({ date: "", name: "" })
  const [hours, setHours] = useState({
    start: "09:00",
    end: "17:00",
    grace: "15",
    saturday: true,
  })
  return (
    <div className="grid gap-6">
      <Card className="gap-0 py-0">
        <div className="border-b p-4">
          <h2 className="font-semibold">Academic year 2026–27 · intakes</h2>
          <p className="text-sm text-muted-foreground">
            Spring (February) and Fall (September) intakes. Manage batches under
            Intakes & batches.
          </p>
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Intake</TableHead>
              <TableHead>Starts</TableHead>
              <TableHead>Ends</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {intakes.map((i) => (
              <TableRow key={i.name}>
                <TableCell className="font-medium">{i.name}</TableCell>
                <TableCell>{i.start}</TableCell>
                <TableCell>{i.end}</TableCell>
                <TableCell>
                  <StatusBadge
                    status={i.status}
                    tone={
                      i.status === "Running"
                        ? "success"
                        : i.status === "Closed"
                          ? "neutral"
                          : "info"
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle
              title="Public holidays"
              description="No classes, exams or staff attendance."
            />
            <ul className="grid gap-2">
              {holidays.map((x) => (
                <li
                  key={x.date + x.name}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm"
                >
                  <span>
                    <span className="font-medium">{x.name}</span>{" "}
                    <span className="text-muted-foreground">
                      · {formatDate(x.date)}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${x.name}`}
                    onClick={() => setHolidays((l) => l.filter((y) => y !== x))}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <TextField
                id="h-name"
                label="Holiday"
                value={h.name}
                onChange={(v) => setH({ ...h, name: v })}
              />
              <TextField
                id="h-date"
                label="Date"
                type="date"
                value={h.date}
                onChange={(v) => setH({ ...h, date: v })}
              />
              <Button
                variant="outline"
                disabled={!h.name.trim() || !h.date}
                onClick={() => {
                  setHolidays((l) =>
                    [...l, h].sort((a, b) => a.date.localeCompare(b.date)),
                  )
                  setH({ date: "", name: "" })
                }}
              >
                <Plus /> Add
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle
              title="Working hours"
              description="Used for staff attendance and late marks."
            />
            <div className="grid grid-cols-3 gap-3">
              <TextField
                id="w-start"
                label="Office opens"
                type="time"
                value={hours.start}
                onChange={(v) => setHours({ ...hours, start: v })}
              />
              <TextField
                id="w-end"
                label="Office closes"
                type="time"
                value={hours.end}
                onChange={(v) => setHours({ ...hours, end: v })}
              />
              <TextField
                id="w-grace"
                label="Late after (min)"
                value={hours.grace}
                onChange={(v) =>
                  setHours({ ...hours, grace: v.replace(/\D/g, "") })
                }
              />
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              Saturday is a working day
              <Switch
                checked={hours.saturday}
                onCheckedChange={(c) => setHours({ ...hours, saturday: c })}
              />
            </label>
          </CardContent>
        </Card>
      </div>
      <SaveBar />
    </div>
  )
}

// ---------- Currencies & tax ----------

export function CurrenciesForm({
  rates,
  slabs,
  withholding,
}: {
  rates: { code: string; name: string; rate: number; base: boolean }[]
  slabs: [number, number, number][]
  withholding: number
}) {
  const [r, setR] = useState(
    rates.map((x) => ({ ...x, rate: String(x.rate), on: true })),
  )
  const [s, setS] = useState(
    slabs.map(([from, fixed, rate]) => ({
      from: String(from),
      fixed: String(fixed),
      rate: String(rate * 100),
    })),
  )
  const [wht, setWht] = useState(String(withholding * 100))
  return (
    <div className="grid gap-6">
      <Card className="gap-0 py-0">
        <div className="border-b p-4">
          <h2 className="font-semibold">Currencies</h2>
          <p className="text-sm text-muted-foreground">
            Fee plans can be priced in any active currency. Rates turn totals
            into PKR for reports.
          </p>
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Currency</TableHead>
              <TableHead className="w-40">1 unit = PKR</TableHead>
              <TableHead>Active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.map((x, i) => (
              <TableRow key={x.code}>
                <TableCell>
                  <span className="font-medium">{x.code}</span>{" "}
                  <span className="text-muted-foreground">{x.name}</span>
                  {x.base && (
                    <StatusBadge status="Base" tone="info" className="ml-2" />
                  )}
                </TableCell>
                <TableCell>
                  <Input
                    aria-label={`${x.code} rate`}
                    className="h-8 w-28"
                    inputMode="decimal"
                    disabled={x.base}
                    value={x.rate}
                    onChange={(e) =>
                      setR((l) =>
                        l.map((y, k) =>
                          k === i
                            ? {
                                ...y,
                                rate: e.target.value.replace(/[^\d.]/g, ""),
                              }
                            : y,
                        ),
                      )
                    }
                  />
                </TableCell>
                <TableCell>
                  <Switch
                    checked={x.on}
                    disabled={x.base}
                    aria-label={`${x.code} active`}
                    onCheckedChange={(c) =>
                      setR((l) =>
                        l.map((y, k) => (k === i ? { ...y, on: c } : y)),
                      )
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card className="gap-0 py-0">
        <div className="border-b p-4">
          <h2 className="font-semibold">Payroll tax</h2>
          <p className="text-sm text-warning">
            Demo values — confirm the current slabs with the institute&apos;s
            tax adviser before the first real payroll.
          </p>
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Yearly income above (PKR)</TableHead>
              <TableHead>Fixed tax (PKR)</TableHead>
              <TableHead>Rate on the amount above (%)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {s.map((x, i) => (
              <TableRow key={i}>
                {(["from", "fixed", "rate"] as const).map((k) => (
                  <TableCell key={k}>
                    <Input
                      aria-label={`Slab ${i + 1} ${k}`}
                      className="h-8 w-32"
                      inputMode="decimal"
                      value={x[k]}
                      onChange={(e) =>
                        setS((l) =>
                          l.map((y, j) =>
                            j === i
                              ? {
                                  ...y,
                                  [k]: e.target.value.replace(/[^\d.]/g, ""),
                                }
                              : y,
                          ),
                        )
                      }
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex flex-wrap items-end gap-3 border-t p-4">
          <TextField
            id="wht"
            label="Withholding for visiting trainers (%)"
            value={wht}
            onChange={(v) => setWht(v.replace(/[^\d.]/g, ""))}
          />
        </div>
      </Card>
      <SaveBar />
    </div>
  )
}

// ---------- Backups ----------

export type Backup = {
  id: string
  at: string
  size: string
  kind: "Automatic" | "Manual"
  status: "Complete" | "Failed"
}

export function BackupsPanel({ initial }: { initial: Backup[] }) {
  const [list, setList] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [restore, setRestore] = useState<Backup | null>(null)
  const [confirm, setConfirm] = useState("")
  const [auto, setAuto] = useState({ on: true, time: "02:00", keep: "30" })

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
          <div>
            <h2 className="font-semibold">Backups</h2>
            <p className="text-sm text-muted-foreground">
              Database and uploaded files, encrypted and stored off-site.
            </p>
          </div>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await new Promise((r) => setTimeout(r, 900))
              const now = new Date()
              setList((l) => [
                {
                  id: `BK-${l.length + 1}`,
                  at: now.toISOString(),
                  size: "412 MB",
                  kind: "Manual",
                  status: "Complete",
                },
                ...l,
              ])
              setBusy(false)
              toast.success("Backup created (Demo)")
            }}
          >
            <DatabaseBackup /> {busy ? "Backing up…" : "Back up now"}
          </Button>
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Taken</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="whitespace-nowrap">
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Asia/Karachi",
                  }).format(new Date(b.at))}{" "}
                  PKT
                </TableCell>
                <TableCell>{b.kind}</TableCell>
                <TableCell className="tabular-nums">{b.size}</TableCell>
                <TableCell>
                  <StatusBadge
                    status={b.status}
                    tone={b.status === "Complete" ? "success" : "danger"}
                  />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {b.status === "Complete" && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          toast(
                            "Download link emailed to the Super Admin (Demo)",
                          )
                        }
                      >
                        <Download /> Download
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRestore(b)}
                      >
                        <RotateCcw /> Restore
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card className="h-fit">
        <CardContent className="grid gap-4">
          <SectionTitle title="Schedule" />
          <label className="flex items-center justify-between gap-3 text-sm">
            Automatic daily backup
            <Switch
              checked={auto.on}
              onCheckedChange={(c) => setAuto({ ...auto, on: c })}
            />
          </label>
          <TextField
            id="bk-time"
            label="Time (PKT)"
            type="time"
            value={auto.time}
            onChange={(v) => setAuto({ ...auto, time: v })}
          />
          <TextField
            id="bk-keep"
            label="Keep for (days)"
            value={auto.keep}
            onChange={(v) => setAuto({ ...auto, keep: v.replace(/\D/g, "") })}
          />
          <SaveBar label="Save schedule" />
        </CardContent>
      </Card>

      <Dialog
        open={!!restore}
        onOpenChange={(o) => {
          if (!o) {
            setRestore(null)
            setConfirm("")
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Restore this backup?</DialogTitle>
            <DialogDescription>
              Everything entered after it was taken is replaced. A fresh backup
              is taken first, and everyone is signed out during the restore.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="bk-confirm">
              Type RESTORE to confirm
            </FieldLabel>
            <Input
              id="bk-confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRestore(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={confirm !== "RESTORE"}
              onClick={() => {
                toast.success("Restore requested", {
                  description:
                    "Super Admins get an email when it finishes. (Demo)",
                })
                setRestore(null)
                setConfirm("")
              }}
            >
              Restore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
