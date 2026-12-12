"use client"

import { FileSpreadsheet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { PrintButton } from "@/components/shared/print-button"
import type { CentreOption } from "@/components/accounting/voucher-editor"

export const ALL_CENTRES = "all"

export type StatementFilters = {
  from: string
  to: string
  costCentre: string
  compare: boolean
}

/** Period, cost centre and "compare" switch, with export and print. */
export function StatementControls({
  value,
  onChange,
  presets,
  costCentres,
  onExport,
  printTarget,
}: {
  value: StatementFilters
  onChange: (value: StatementFilters) => void
  presets: { label: string; from: string; to: string }[]
  costCentres: CentreOption[]
  onExport: () => void
  printTarget: string
}) {
  const preset =
    presets.find((p) => p.from === value.from && p.to === value.to)?.label ??
    "Custom"
  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ChoiceField
            id="st-period"
            label="Period"
            value={preset}
            options={[...presets.map((p) => p.label), "Custom"]}
            onChange={(label) => {
              const p = presets.find((x) => x.label === label)
              if (p) onChange({ ...value, from: p.from, to: p.to })
            }}
          />
          <InputField
            id="st-from"
            label="From"
            type="date"
            value={value.from}
            onChange={(from) => onChange({ ...value, from })}
          />
          <InputField
            id="st-to"
            label="To"
            type="date"
            value={value.to}
            onChange={(to) => onChange({ ...value, to })}
          />
          <ChoiceField
            id="st-centre"
            label="Cost centre (profit & loss)"
            value={value.costCentre}
            options={[
              { value: ALL_CENTRES, label: "All centres" },
              ...costCentres.map((c) => ({ value: c.code, label: c.name })),
            ]}
            onChange={(costCentre) => onChange({ ...value, costCentre })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="st-compare"
              checked={value.compare}
              onCheckedChange={(compare) => onChange({ ...value, compare })}
            />
            <Label htmlFor="st-compare">Compare with previous period</Label>
          </div>
          <div className="ms-auto flex gap-2">
            <Button variant="outline" onClick={onExport}>
              <FileSpreadsheet /> Export Excel
            </Button>
            <PrintButton targetId={printTarget} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
