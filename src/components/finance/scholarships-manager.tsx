"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Award, Pencil, Plus } from "lucide-react"
import { DeleteButton } from "@/components/shared/delete-button"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { EmptyState } from "@/components/shared/empty-state"
import { FormDialog } from "@/components/shared/form-dialog"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import {
  deleteScholarship,
  saveScholarship,
} from "@/server/modules/fees/actions"
import type {
  ScholarshipKind,
  ScholarshipRow,
} from "@/server/modules/fees/scholarships"

const kinds: ScholarshipKind[] = ["Merit", "Need", "Sports", "Other"]
const NO_STUDENT = "none"

type Draft = {
  id: string
  name: string
  kind: ScholarshipKind
  by: "percent" | "amount"
  value: string
  rule: string
  studentId: string
  validUntil: string
}
const blank: Draft = {
  id: "",
  name: "",
  kind: "Merit",
  by: "percent",
  value: "25",
  rule: "",
  studentId: NO_STUDENT,
  validUntil: "",
}
const toDraft = (s: ScholarshipRow): Draft => ({
  id: s.id,
  name: s.name,
  kind: s.kind,
  by: s.amount ? "amount" : "percent",
  value: String(s.amount ?? s.percent ?? ""),
  rule: s.rule,
  studentId: s.studentId ?? NO_STUDENT,
  validUntil: s.validUntil ?? "",
})

/**
 * Scholarships: a percent or a fixed amount off a student's fee. One given to
 * a student is applied on their next enrolment until it expires.
 */
export function ScholarshipsManager({
  rows,
  students,
  canEdit,
}: {
  rows: ScholarshipRow[]
  students: { id: string; studentNo: string; name: string }[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [view, setView] = useState<RecordView>("grid")
  const [draft, setDraft] = useState<Draft | null>(null)
  const [touched, setTouched] = useState(false)
  const [saving, startSaving] = useTransition()
  const value = Number(draft?.value) || 0
  const errors = draft && {
    name: draft.name.trim().length >= 3 ? null : "Enter a name",
    value:
      draft.by === "percent"
        ? value > 0 && value <= 100
          ? null
          : "Between 1 and 100"
        : value > 0
          ? null
          : "Enter an amount",
  }

  const open = (d: Draft) => {
    setTouched(false)
    setDraft(d)
  }

  const save = () => {
    setTouched(true)
    if (!draft || errors?.name || errors?.value) return
    startSaving(async () => {
      const result = await saveScholarship({
        id: draft.id,
        name: draft.name,
        kind: draft.kind,
        percent: draft.by === "percent" ? value : 0,
        amount: draft.by === "amount" ? value : 0,
        rule: draft.rule,
        studentId: draft.studentId === NO_STUDENT ? "" : draft.studentId,
        validUntil: draft.validUntil,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(draft.id ? "Scholarship updated" : "Scholarship added")
      setDraft(null)
      router.refresh()
    })
  }

  return (
    <div className="grid gap-4">
      <div className="flex justify-end gap-2">
        {rows.length > 0 && <ViewToggle view={view} onChange={setView} />}
        {canEdit && (
          <Button onClick={() => open(blank)}>
            <Plus /> Add scholarship
          </Button>
        )}
      </div>
      {rows.length && view === "list" ? (
        <RecordsView
          view="list"
          items={rows}
          rowKey={(s) => s.id}
          titleLabel="Scholarship"
          title={(s) => s.name}
          fields={[
            {
              label: "Off",
              cell: (s) => (
                <StatusBadge
                  status={
                    s.amount
                      ? `${formatMoney(s.amount)} off`
                      : `${s.percent}% off`
                  }
                  tone={s.expired ? "neutral" : "success"}
                />
              ),
            },
            { label: "Type", cell: (s) => s.kind },
            {
              label: "Student",
              cell: (s) => (s.student ? `${s.student} (${s.studentNo})` : "—"),
            },
            {
              label: "Valid until",
              cell: (s) =>
                s.validUntil
                  ? `${formatDate(s.validUntil)}${s.expired ? " (expired)" : ""}`
                  : "—",
            },
          ]}
          actions={
            canEdit
              ? (s) => (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${s.name}`}
                      onClick={() => open(toDraft(s))}
                    >
                      <Pencil />
                    </Button>
                    <DeleteButton
                      size="icon"
                      what="scholarship"
                      name={s.name}
                      remove={() => deleteScholarship({ id: s.id })}
                    />
                  </>
                )
              : undefined
          }
        />
      ) : rows.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((s) => (
            <Card key={s.id} className="gap-2 p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-2 font-medium">
                  <Award className="size-4 text-muted-foreground" /> {s.name}
                </p>
                <div className="flex items-center gap-1">
                  <StatusBadge
                    status={
                      s.amount
                        ? `${formatMoney(s.amount)} off`
                        : `${s.percent}% off`
                    }
                    tone={s.expired ? "neutral" : "success"}
                  />
                  {canEdit && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${s.name}`}
                        onClick={() => open(toDraft(s))}
                      >
                        <Pencil />
                      </Button>
                      <DeleteButton
                        size="icon"
                        what="scholarship"
                        name={s.name}
                        remove={() => deleteScholarship({ id: s.id })}
                      />
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {s.kind} · {s.rule || "No rule written"}
              </p>
              <p className="text-xs">
                {s.student
                  ? `${s.student} (${s.studentNo})`
                  : "Not given to a student yet"}
                {s.validUntil &&
                  ` · ${s.expired ? "expired" : "valid until"} ${formatDate(s.validUntil)}`}
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Award}
          title="No scholarships yet"
          description="Add one and give it to a student; it comes off their fee when they enrol."
        />
      )}
      <FormDialog
        open={!!draft}
        onOpenChange={(o) => !o && setDraft(null)}
        title={draft?.id ? "Edit scholarship" : "Add scholarship"}
        description="Applied to the student's invoice at enrolment, while it is valid. Invoices already made do not change."
        saveLabel={saving ? "Saving…" : "Save"}
        onSave={save}
      >
        {draft && (
          <>
            <InputField
              id="sc-name"
              label="Name"
              value={draft.name}
              onChange={(name) => setDraft({ ...draft, name })}
              error={touched ? errors?.name : null}
            />
            <div className="grid grid-cols-2 gap-4">
              <ChoiceField
                id="sc-kind"
                label="Kind"
                value={draft.kind}
                options={kinds}
                onChange={(v) =>
                  setDraft({ ...draft, kind: v as ScholarshipKind })
                }
              />
              <ChoiceField
                id="sc-by"
                label="Off the fee as"
                value={draft.by}
                options={[
                  { value: "percent", label: "Percent" },
                  { value: "amount", label: "Fixed amount" },
                ]}
                onChange={(v) => setDraft({ ...draft, by: v as Draft["by"] })}
              />
            </div>
            <InputField
              id="sc-value"
              label={draft.by === "percent" ? "Discount %" : "Amount off"}
              inputMode="numeric"
              value={draft.value}
              onChange={(v) =>
                setDraft({ ...draft, value: v.replace(/\D/g, "") })
              }
              error={touched ? errors?.value : null}
            />
            <ChoiceField
              id="sc-student"
              label="Given to"
              value={draft.studentId}
              options={[
                { value: NO_STUDENT, label: "Nobody yet" },
                ...students.map((s) => ({
                  value: s.id,
                  label: `${s.name} · ${s.studentNo}`,
                })),
              ]}
              onChange={(studentId) => setDraft({ ...draft, studentId })}
            />
            <InputField
              id="sc-until"
              label="Valid until (optional)"
              type="date"
              value={draft.validUntil}
              onChange={(validUntil) => setDraft({ ...draft, validUntil })}
            />
            <InputField
              id="sc-rule"
              label="Who qualifies"
              value={draft.rule}
              onChange={(rule) => setDraft({ ...draft, rule })}
            />
          </>
        )}
      </FormDialog>
    </div>
  )
}
