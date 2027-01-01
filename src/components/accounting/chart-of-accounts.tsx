"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  BookOpen,
  Ban,
  History,
  Landmark,
  Pencil,
  Plus,
  Power,
  Wallet,
} from "lucide-react"
import { toast } from "sonner"
import { DeleteButton } from "@/components/shared/delete-button"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { EmptyState } from "@/components/shared/empty-state"
import { FormDialog } from "@/components/shared/form-dialog"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  Amount,
  accountTypeTone,
  formatAmount,
} from "@/components/accounting/shared"
import {
  accountError,
  accountTypes,
  isSystemAccount,
} from "@/lib/accounting-rules"
import type { ActionResult } from "@/server/actions/define-action"
import {
  deleteAccount,
  deleteCostCentre,
  postEarlier,
  saveAccount,
  saveCostCentre,
  setUpStandardChart,
} from "@/server/modules/accounting/actions"
import type {
  AccountRow,
  CostCentreRow,
} from "@/server/modules/accounting/accounts"

const kinds = ["Ordinary", "Bank", "Cash"] as const
type Draft = {
  isNew: boolean
  code: string
  name: string
  type: string
  kind: string
  active: boolean
}
const blank: Draft = {
  isNew: true,
  code: "",
  name: "",
  type: "",
  kind: "Ordinary",
  active: true,
}
const kindOf = (r: AccountRow) =>
  r.isBank ? "Bank" : r.isCash ? "Cash" : "Ordinary"

/** Saves through a server action, reports errors and refreshes on success. */
function useSave() {
  const router = useRouter()
  const [saving, start] = useTransition()
  const run = <T,>(
    call: () => Promise<ActionResult<T>>,
    done: (data: T) => void,
  ) =>
    start(async () => {
      const result = await call()
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      done(result.data)
      router.refresh()
    })
  return { saving, run }
}

/** Accounts grouped by type, with their balance from the journal. */
export function ChartOfAccounts({
  rows,
  canEdit,
}: {
  rows: AccountRow[]
  canEdit: boolean
}) {
  const { saving, run } = useSave()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [tried, setTried] = useState(false)
  const fixed = !!draft && !draft.isNew && isSystemAccount(draft.code)
  const error =
    draft?.isNew &&
    accountError(
      draft,
      rows.map((r) => r.code),
    )

  if (!rows.length)
    return (
      <EmptyState
        icon={BookOpen}
        title="No chart of accounts yet"
        description="Start from the standard chart: cash, bank, fee income, expense accounts by category, five cost centres and this financial year. You can rename and add accounts afterwards."
        action={
          canEdit && (
            <Button
              disabled={saving}
              onClick={() =>
                run(
                  () => setUpStandardChart(),
                  (r) =>
                    toast.success("Chart of accounts set up", {
                      description: `${r.accounts} accounts, ${r.costCentres} cost centres, ${r.year}.`,
                    }),
                )
              }
            >
              <BookOpen /> Set up the standard chart
            </Button>
          )
        }
      />
    )

  const open = (d: Draft) => {
    setTried(false)
    setDraft(d)
  }

  const save = () => {
    setTried(true)
    if (!draft || error) return
    run(
      () =>
        saveAccount({
          isNew: draft.isNew,
          code: draft.code,
          name: draft.name,
          type: draft.type,
          kind: draft.kind,
          active: draft.active,
        }),
      (r) => {
        toast.success(
          `Account ${r.code} ${draft.isNew ? "added" : "updated"}`,
          { description: draft.name },
        )
        setDraft(null)
      },
    )
  }

  const switchTo = (r: AccountRow, active: boolean) => {
    if (!active && r.balance !== 0) {
      toast.error(`${r.code} still has a balance`, {
        description: `Move ${formatAmount(r.balance)} to another account with a journal voucher first.`,
      })
      return
    }
    run(
      () =>
        saveAccount({
          isNew: false,
          code: r.code,
          name: r.name,
          type: r.type,
          kind: kindOf(r),
          active,
        }),
      () => toast.success(`${r.code} switched ${active ? "on" : "off"}`),
    )
  }

  return (
    <div className="grid gap-4">
      {canEdit && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={saving}
            title="Posts fee receipts, refunds and expenses recorded before the chart was set up. Anything already posted is skipped."
            onClick={() =>
              run(
                () => postEarlier(),
                (r) =>
                  toast.success(
                    r.payments + r.reversals + r.refunds + r.expenses
                      ? "Earlier items posted"
                      : "Nothing left to post",
                    {
                      description: `${r.payments} receipts, ${r.reversals} voided receipts, ${r.refunds} refunds, ${r.expenses} expenses.`,
                    },
                  ),
              )
            }
          >
            <History /> Post earlier fees and expenses
          </Button>
          <Button onClick={() => open(blank)}>
            <Plus /> Add account
          </Button>
        </div>
      )}
      {accountTypes.map((type) => {
        const group = rows.filter((r) => r.type === type)
        const total = group.reduce((n, r) => n + r.balance, 0)
        return (
          <Card key={type} className="gap-0 py-0">
            <CardContent className="p-4">
              <SectionTitle
                title={`${type} accounts`}
                description={`${group.length} accounts · balance ${formatAmount(total)}`}
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Code</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-end">Balance</TableHead>
                    <TableHead className="w-40" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.map((r) => (
                    <TableRow
                      key={r.code}
                      className={r.active ? undefined : "opacity-50"}
                    >
                      <TableCell className="font-mono text-xs">
                        {r.code}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-2 font-medium">
                          {r.name}
                          {r.isBank && (
                            <Landmark
                              className="size-3.5 text-muted-foreground"
                              aria-label="Bank account"
                            />
                          )}
                          {r.isCash && (
                            <Wallet
                              className="size-3.5 text-muted-foreground"
                              aria-label="Cash account"
                            />
                          )}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={r.active ? r.type : "Inactive"}
                          tone={r.active ? accountTypeTone[r.type] : "neutral"}
                        />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={r.balance} />
                      </TableCell>
                      <TableCell className="text-end">
                        {canEdit && (
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Edit ${r.code}`}
                              onClick={() =>
                                open({
                                  isNew: false,
                                  code: r.code,
                                  name: r.name,
                                  type: r.type,
                                  kind: kindOf(r),
                                  active: r.active,
                                })
                              }
                            >
                              <Pencil />
                            </Button>
                            {!r.active && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={saving}
                                onClick={() => switchTo(r, true)}
                              >
                                <Power /> Switch on
                              </Button>
                            )}
                            {r.active && !isSystemAccount(r.code) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={saving}
                                onClick={() => switchTo(r, false)}
                              >
                                <Ban /> Switch off
                              </Button>
                            )}
                            {!isSystemAccount(r.code) && (
                              <DeleteButton
                                size="icon"
                                what="account"
                                name={`${r.code} ${r.name}`}
                                remove={() => deleteAccount({ code: r.code })}
                              />
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )
      })}

      <FormDialog
        open={!!draft}
        onOpenChange={(o) => !o && setDraft(null)}
        title={draft?.isNew ? "Add account" : `Edit account ${draft?.code}`}
        description={
          fixed
            ? "The app posts to this account by itself, so only its name can change."
            : "Codes group by type: 1 assets, 2 liabilities, 3 equity, 4 income, 5 expenses. An account with postings keeps its type."
        }
        saveLabel={saving ? "Saving…" : "Save"}
        onSave={save}
      >
        {draft && (
          <>
            {draft.isNew && (
              <InputField
                id="acc-code"
                label="Code"
                inputMode="numeric"
                value={draft.code}
                onChange={(code) => setDraft({ ...draft, code })}
              />
            )}
            <InputField
              id="acc-name"
              label="Name"
              value={draft.name}
              onChange={(name) => setDraft({ ...draft, name })}
            />
            {!fixed && (
              <>
                <ChoiceField
                  id="acc-type"
                  label="Type"
                  value={draft.type}
                  options={accountTypes}
                  onChange={(type) => setDraft({ ...draft, type })}
                />
                <ChoiceField
                  id="acc-kind"
                  label="Kind"
                  value={draft.kind}
                  options={[...kinds]}
                  onChange={(kind) => setDraft({ ...draft, kind })}
                />
              </>
            )}
            {tried && error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </>
        )}
      </FormDialog>
    </div>
  )
}

/** Cost centres, to tag income and spending by campus or department. */
export function CostCentres({
  rows,
  canEdit,
}: {
  rows: CostCentreRow[]
  canEdit: boolean
}) {
  const { saving, run } = useSave()
  const [draft, setDraft] = useState<{
    id: string
    code: string
    name: string
    kind: string
  } | null>(null)

  const save = () => {
    if (!draft) return
    run(
      () => saveCostCentre(draft),
      () => {
        toast.success(`Cost centre ${draft.code.toUpperCase()} saved`)
        setDraft(null)
      },
    )
  }

  return (
    <div className="grid gap-4">
      {canEdit && (
        <div className="flex justify-end">
          <Button
            onClick={() =>
              setDraft({ id: "", code: "", name: "", kind: "Department" })
            }
          >
            <Plus /> Add cost centre
          </Button>
        </div>
      )}
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          {rows.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Code</TableHead>
                  <TableHead>Cost centre</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">
                      {c.code}
                    </TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={c.kind}
                        tone={c.kind === "Campus" ? "info" : "neutral"}
                      />
                    </TableCell>
                    <TableCell>
                      {canEdit && (
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${c.code}`}
                            onClick={() => setDraft({ ...c })}
                          >
                            <Pencil />
                          </Button>
                          <DeleteButton
                            size="icon"
                            what="cost centre"
                            name={`${c.code} ${c.name}`}
                            remove={() => deleteCostCentre({ id: c.id })}
                          />
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">
              No cost centres yet.
            </p>
          )}
        </CardContent>
      </Card>
      <FormDialog
        open={!!draft}
        onOpenChange={(o) => !o && setDraft(null)}
        title={draft?.id ? `Edit ${draft.code}` : "Add cost centre"}
        description="A short code (letters or digits) and whether it is a campus or a department."
        saveLabel={saving ? "Saving…" : "Save"}
        onSave={save}
      >
        {draft && (
          <>
            <InputField
              id="cc-code"
              label="Code"
              value={draft.code}
              onChange={(code) => setDraft({ ...draft, code })}
            />
            <InputField
              id="cc-name"
              label="Name"
              value={draft.name}
              onChange={(name) => setDraft({ ...draft, name })}
            />
            <ChoiceField
              id="cc-kind"
              label="Kind"
              value={draft.kind}
              options={["Campus", "Department"]}
              onChange={(kind) => setDraft({ ...draft, kind })}
            />
          </>
        )}
      </FormDialog>
    </div>
  )
}
