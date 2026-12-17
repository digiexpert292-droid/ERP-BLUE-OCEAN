"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CalendarClock, ListTree, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { DeleteButton } from "@/components/shared/delete-button"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { FormDialog } from "@/components/shared/form-dialog"
import { StatusBadge } from "@/components/shared/status-badge"
import { Amount, formatAmount } from "@/components/accounting/shared"
import { VoucherPrint } from "@/components/accounting/voucher-print"
import {
  assetError,
  depreciationRun,
  depreciationSchedule,
  disposal,
  type Account,
  type DepreciationMethod,
  type JournalEntry,
} from "@/lib/accounting-rules"
import type { CentreOption as CostCentre } from "@/components/accounting/voucher-editor"
import type { ActionResult } from "@/server/actions/define-action"
import {
  deleteAsset,
  disposeAsset,
  runDepreciation,
  saveAsset,
} from "@/server/modules/accounting/actions"
import type { AssetRow as FixedAsset } from "@/server/modules/accounting/assets"
import { formatDate } from "@/lib/time"

const methods: DepreciationMethod[] = ["Straight line", "Reducing balance"]
const digits = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0

type Row = FixedAsset

/** Asset register with book values, schedules, the monthly depreciation run and disposals. */
export function FixedAssets({
  initial,
  accounts,
  categories,
  costCentres,
  runMonth,
  today,
  canEdit,
}: {
  initial: FixedAsset[]
  accounts: Account[]
  /** Fixed-asset accounts; each is an asset category. */
  categories: Account[]
  costCentres: CostCentre[]
  /** Next month to depreciate (null when every ended month is done). */
  runMonth: string | null
  today: string
  canEdit: boolean
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const rows: Row[] = initial
  const [view, setView] = useState<RecordView>("list")
  const [viewing, setViewing] = useState<Row | null>(null)
  const [adding, setAdding] = useState(false)
  const [running, setRunning] = useState(false)
  const [disposing, setDisposing] = useState<Row | null>(null)

  /** Runs a server action; on success reports, closes and refreshes. */
  const send = <T,>(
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

  const active = rows.filter((r) => !r.disposedOn)
  const valueOf = (a: FixedAsset) => {
    const accumulated = depreciationSchedule(a, today).reduce(
      (n, r) => n + r.charge,
      0,
    )
    return { accumulated, bookValue: a.cost - accumulated }
  }
  const totals = active.reduce(
    (t, a) => {
      const v = valueOf(a)
      return {
        cost: t.cost + a.cost,
        accumulated: t.accumulated + v.accumulated,
        bookValue: t.bookValue + v.bookValue,
      }
    },
    { cost: 0, accumulated: 0, bookValue: 0 },
  )
  const run = runMonth ? depreciationRun(active, runMonth) : null
  const runLabel = runMonth
    ? formatDate(`${runMonth}-01`, { month: "long", year: "numeric" })
    : ""

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap justify-end gap-2">
        {canEdit && runMonth && (
          <Button
            variant="outline"
            disabled={!run || saving}
            onClick={() => setRunning(true)}
          >
            <CalendarClock /> Run depreciation for {runLabel}
          </Button>
        )}
        {canEdit && (
          <Button disabled={!categories.length} onClick={() => setAdding(true)}>
            <Plus /> Add asset
          </Button>
        )}
        {rows.length > 0 && <ViewToggle view={view} onChange={setView} />}
      </div>

      {view === "grid" ? (
        <RecordsView
          view="grid"
          items={rows}
          rowKey={(a) => a.tag}
          title={(a) => (
            <div className={a.disposedOn ? "opacity-50" : undefined}>
              <p className="font-medium">{a.name}</p>
              <p className="text-xs font-normal text-muted-foreground">
                <span className="font-mono">{a.tag}</span> · {a.category}
              </p>
            </div>
          )}
          fields={[
            { label: "Bought", cell: (a) => formatDate(a.purchasedOn) },
            {
              label: "Method",
              cell: (a) =>
                a.method === "Straight line"
                  ? `Straight line, ${a.lifeMonths} months`
                  : `Reducing ${a.ratePercent}% a year`,
            },
            { label: "Cost", cell: (a) => <Amount value={a.cost} /> },
            {
              label: "Depreciation",
              cell: (a) => <Amount value={valueOf(a).accumulated} />,
            },
            {
              label: "Book value",
              cell: (a) => <Amount value={valueOf(a).bookValue} strong />,
            },
          ]}
          actions={(a) =>
            a.disposedOn ? (
              <StatusBadge
                status={`Disposed ${formatDate(a.disposedOn)}`}
                tone="neutral"
              />
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setViewing(a)}>
                  <ListTree /> Schedule
                </Button>
                {canEdit && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDisposing(a)}
                    >
                      <Trash2 /> Dispose
                    </Button>
                    <DeleteButton
                      size="icon"
                      what="asset"
                      name={`${a.tag} ${a.name} (only before any depreciation; its purchase posting is reversed)`}
                      remove={() => deleteAsset({ id: a.id })}
                    />
                  </>
                )}
              </>
            )
          }
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-end">Cost</TableHead>
                  <TableHead className="text-end">
                    Depreciation to date
                  </TableHead>
                  <TableHead className="text-end">Book value</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => {
                  const v = valueOf(a)
                  return (
                    <TableRow
                      key={a.tag}
                      className={a.disposedOn ? "opacity-50" : undefined}
                    >
                      <TableCell>
                        <p className="font-medium">{a.name}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{a.tag}</span> ·{" "}
                          {a.category} ·{" "}
                          {costCentres.find((c) => c.code === a.costCentre)
                            ?.name ?? a.costCentre}{" "}
                          · bought {formatDate(a.purchasedOn)}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {a.method === "Straight line"
                          ? `Straight line, ${a.lifeMonths} months`
                          : `Reducing ${a.ratePercent}% a year`}
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={a.cost} />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={v.accumulated} />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={v.bookValue} strong />
                      </TableCell>
                      <TableCell className="text-end whitespace-nowrap">
                        {a.disposedOn ? (
                          <StatusBadge
                            status={`Disposed ${formatDate(a.disposedOn)}`}
                            tone="neutral"
                          />
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setViewing(a)}
                            >
                              <ListTree /> Schedule
                            </Button>
                            {canEdit && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDisposing(a)}
                                >
                                  <Trash2 /> Dispose
                                </Button>
                                <DeleteButton
                                  size="icon"
                                  what="asset"
                                  name={`${a.tag} ${a.name} (only before any depreciation; its purchase posting is reversed)`}
                                  remove={() => deleteAsset({ id: a.id })}
                                />
                              </>
                            )}
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2} className="font-semibold">
                    Total in use
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={totals.cost} strong />
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={totals.accumulated} strong />
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={totals.bookValue} strong />
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>
      )}

      <Sheet open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <SheetContent className="w-full gap-0 sm:max-w-lg">
          {viewing && <ScheduleView asset={viewing} today={today} />}
        </SheetContent>
      </Sheet>

      <Dialog open={running} onOpenChange={setRunning}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Depreciation for {runLabel}</DialogTitle>
            <DialogDescription>
              One journal voucher: depreciation charged to each cost centre,
              credited to accumulated depreciation.
            </DialogDescription>
          </DialogHeader>
          {run && <VoucherPrint entry={run} accounts={accounts} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRunning(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving || !runMonth}
              onClick={() =>
                runMonth &&
                send(
                  () => runDepreciation({ month: runMonth }),
                  (r) => {
                    toast.success(`${r.voucher} posted`, {
                      description: `Depreciation ${formatAmount(r.amount)}.`,
                    })
                    setRunning(false)
                  },
                )
              }
            >
              Post voucher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {adding && (
        <AddAssetDialog
          categories={categories}
          costCentres={costCentres}
          today={today}
          takenTags={rows.map((r) => r.tag)}
          onClose={() => setAdding(false)}
          onSave={(asset) =>
            send(
              () =>
                saveAsset({
                  tag: asset.tag,
                  name: asset.name,
                  account: asset.account,
                  costCentre: asset.costCentre || undefined,
                  cost: asset.cost,
                  salvage: asset.salvage,
                  purchasedOn: asset.purchasedOn,
                  method: asset.method,
                  lifeMonths: asset.lifeMonths,
                  ratePercent: asset.ratePercent,
                }),
              (r) => {
                setAdding(false)
                toast.success(`${asset.tag} added to the register`, {
                  description: `${asset.name} · ${formatAmount(asset.cost)} · purchase posted (${r.voucher})`,
                })
              },
            )
          }
        />
      )}
      {disposing && (
        <DisposeDialog
          asset={disposing}
          today={today}
          onClose={() => setDisposing(null)}
          onPost={(date, _entry, result, salePrice) =>
            send(
              () => disposeAsset({ assetId: disposing.id, date, salePrice }),
              (r) => {
                toast.success(`${disposing.tag} disposed (${r.voucher})`, {
                  description: result,
                })
                setDisposing(null)
              },
            )
          }
        />
      )}
    </div>
  )
}

function ScheduleView({ asset, today }: { asset: FixedAsset; today: string }) {
  const schedule = depreciationSchedule(asset, today)
  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{asset.name}</SheetTitle>
        <SheetDescription>
          {asset.tag} · cost {formatAmount(asset.cost)}, salvage{" "}
          {formatAmount(asset.salvage)}. Months that have ended so far.
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 overflow-y-auto p-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-end">Charge</TableHead>
              <TableHead className="text-end">Book value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedule.map((r) => (
              <TableRow key={r.month}>
                <TableCell>
                  {formatDate(`${r.month}-01`, {
                    month: "short",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={r.charge} />
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={r.bookValue} />
                </TableCell>
              </TableRow>
            ))}
            {!schedule.length && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-6 text-center text-muted-foreground"
                >
                  Depreciation starts after the first full month.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

function AddAssetDialog({
  categories,
  costCentres,
  today,
  takenTags,
  onClose,
  onSave,
}: {
  categories: Account[]
  costCentres: CostCentre[]
  today: string
  takenTags: string[]
  onClose: () => void
  onSave: (asset: Omit<FixedAsset, "id">) => void
}) {
  const [d, setD] = useState({
    tag: `FA-${String(takenTags.length + 1).padStart(3, "0")}`,
    name: "",
    account: categories[0]?.code ?? "",
    costCentre: costCentres[0]?.code ?? "",
    cost: "",
    salvage: "0",
    purchasedOn: today,
    method: "Straight line" as DepreciationMethod,
    life: "36",
    rate: "20",
  })
  const [tried, setTried] = useState(false)
  const straight = d.method === "Straight line"
  const asset = {
    tag: d.tag.trim(),
    name: d.name.trim(),
    cost: digits(d.cost),
    salvage: digits(d.salvage),
    purchasedOn: d.purchasedOn,
    method: d.method,
    lifeMonths: straight ? digits(d.life) : undefined,
    ratePercent: straight ? undefined : digits(d.rate),
  }
  const error = assetError(asset, takenTags)

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Add asset"
      description="Depreciation starts the month after purchase (the same month if bought on the 1st)."
      saveLabel="Add asset"
      onSave={() => {
        setTried(true)
        if (error) return
        onSave({
          ...asset,
          account: d.account,
          category: categories.find((c) => c.code === d.account)?.name ?? "",
          costCentre: d.costCentre,
        })
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <InputField
          id="fa-tag"
          label="Tag"
          value={d.tag}
          onChange={(tag) => setD({ ...d, tag })}
        />
        <InputField
          id="fa-name"
          label="Name"
          value={d.name}
          onChange={(name) => setD({ ...d, name })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ChoiceField
          id="fa-category"
          label="Category"
          value={d.account}
          options={categories.map((c) => ({ value: c.code, label: c.name }))}
          onChange={(account) => setD({ ...d, account })}
        />
        <ChoiceField
          id="fa-centre"
          label="Cost centre"
          value={d.costCentre}
          options={costCentres.map((c) => ({ value: c.code, label: c.name }))}
          onChange={(costCentre) => setD({ ...d, costCentre })}
        />
        <InputField
          id="fa-cost"
          label="Cost (PKR)"
          inputMode="numeric"
          value={d.cost}
          onChange={(cost) => setD({ ...d, cost })}
        />
        <InputField
          id="fa-salvage"
          label="Salvage value (PKR)"
          inputMode="numeric"
          value={d.salvage}
          onChange={(salvage) => setD({ ...d, salvage })}
        />
        <InputField
          id="fa-date"
          label="Purchased on"
          type="date"
          value={d.purchasedOn}
          onChange={(purchasedOn) => setD({ ...d, purchasedOn })}
        />
        <ChoiceField
          id="fa-method"
          label="Method"
          value={d.method}
          options={methods}
          onChange={(method) =>
            setD({ ...d, method: method as DepreciationMethod })
          }
        />
      </div>
      {straight ? (
        <InputField
          id="fa-life"
          label="Useful life (months)"
          inputMode="numeric"
          value={d.life}
          onChange={(life) => setD({ ...d, life })}
        />
      ) : (
        <InputField
          id="fa-rate"
          label="Rate (% a year)"
          inputMode="numeric"
          value={d.rate}
          onChange={(rate) => setD({ ...d, rate })}
        />
      )}
      {tried && error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </FormDialog>
  )
}

function DisposeDialog({
  asset,
  today,
  onClose,
  onPost,
}: {
  asset: FixedAsset
  today: string
  onClose: () => void
  onPost: (
    date: string,
    entry: JournalEntry,
    result: string,
    salePrice: number,
  ) => void
}) {
  const [date, setDate] = useState(today)
  const [price, setPrice] = useState("")
  const d = disposal(asset, date, digits(price))
  const result =
    d.gain === 0
      ? "No gain or loss."
      : d.gain > 0
        ? `Gain on disposal ${formatAmount(d.gain)}.`
        : `Loss on disposal ${formatAmount(-d.gain)}.`

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Dispose ${asset.tag}`}
      description={`${asset.name}. Leave the price empty if it was scrapped.`}
      saveLabel="Post disposal"
      onSave={() => onPost(date, d.entry, result, digits(price))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField
          id="dp-date"
          label="Date"
          type="date"
          value={date}
          onChange={setDate}
        />
        <InputField
          id="dp-price"
          label="Sale price (PKR)"
          inputMode="numeric"
          value={price}
          onChange={setPrice}
        />
      </div>
      <dl className="grid gap-1.5 rounded-lg bg-muted/50 p-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Cost</dt>
          <dd>
            <Amount value={asset.cost} />
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Depreciation to date</dt>
          <dd>
            <Amount value={d.accumulated} />
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Book value</dt>
          <dd>
            <Amount value={d.bookValue} />
          </dd>
        </div>
        <div className="flex justify-between border-t pt-1.5 font-semibold">
          <dt>{d.gain >= 0 ? "Gain" : "Loss"}</dt>
          <dd className={d.gain < 0 ? "text-destructive" : "text-success"}>
            {formatAmount(Math.abs(d.gain))}
          </dd>
        </div>
      </dl>
    </FormDialog>
  )
}
