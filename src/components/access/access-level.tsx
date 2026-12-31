"use client"

import { Lock } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  accessLevelLabels,
  accessLevels,
  trainerPermissions,
  type AccessLevel,
  type TrainerPermissionKey,
} from "@/lib/rbac"
import { cn } from "@/lib/utils"

export const levelStyles: Record<AccessLevel, string> = {
  full: "bg-success/10 text-success ring-success/25",
  view: "bg-ocean-500/10 text-ocean-600 ring-ocean-500/25 dark:text-wave-400",
  own: "bg-warning/10 text-warning ring-warning/25",
  none: "bg-muted text-muted-foreground ring-border",
}

export function AccessBadge({
  level,
  className,
}: {
  level: AccessLevel
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        levelStyles[level],
        className,
      )}
    >
      {level === "none" ? "—" : accessLevelLabels[level]}
    </span>
  )
}

type AccessLevelSelectProps = {
  value: AccessLevel | "default"
  onChange: (value: AccessLevel | "default") => void
  /** Adds a "Role default (x)" option for per-person overrides. */
  roleDefault?: AccessLevel
  locked?: boolean
  label: string
}

export function AccessLevelSelect({
  value,
  onChange,
  roleDefault,
  locked,
  label,
}: AccessLevelSelectProps) {
  if (locked) {
    return (
      <span
        className="inline-flex items-center gap-1"
        title="This can't be changed here"
      >
        <AccessBadge level={value === "default" ? roleDefault! : value} />
        <Lock className="size-3 text-muted-foreground" />
      </span>
    )
  }

  const shown = value === "default" ? roleDefault! : value
  const items = [
    ...(roleDefault
      ? [
          {
            value: "default",
            label: `Role default · ${accessLevelLabels[roleDefault]}`,
          },
        ]
      : []),
    ...accessLevels.map((l) => ({ value: l, label: accessLevelLabels[l] })),
  ]

  return (
    <Select
      value={value}
      items={items}
      onValueChange={(v) => v && onChange(v as AccessLevel | "default")}
    >
      <SelectTrigger
        size="sm"
        aria-label={label}
        className={cn(
          "h-7 min-w-24 border-0 font-medium ring-1 ring-inset",
          levelStyles[shown],
          value === "default" && roleDefault && "opacity-70",
        )}
      >
        <SelectValue>
          {value === "default"
            ? `Default · ${accessLevelLabels[shown]}`
            : accessLevelLabels[shown]}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

type TrainerSwitchListProps = {
  values: Record<TrainerPermissionKey, boolean>
  /** Shown but not changeable. */
  disabled?: boolean
  onChange: (key: TrainerPermissionKey, value: boolean) => void
}

/** The 13 per-trainer switches from the plan, each with its usage hint. */
export function TrainerSwitchList({
  values,
  disabled,
  onChange,
}: TrainerSwitchListProps) {
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {trainerPermissions.map((p) => (
        <li key={p.key} className="flex items-center gap-4 px-4 py-3">
          <div className="min-w-0 flex-1">
            <label htmlFor={`sw-${p.key}`} className="text-sm font-medium">
              {p.label}
            </label>
            <p className="text-xs text-muted-foreground">{p.hint}</p>
          </div>
          <Switch
            id={`sw-${p.key}`}
            checked={values[p.key]}
            disabled={disabled}
            onCheckedChange={(checked) => onChange(p.key, checked)}
          />
        </li>
      ))}
    </ul>
  )
}
