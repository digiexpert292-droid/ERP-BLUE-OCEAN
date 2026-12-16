import "server-only"
import { z } from "zod"
import {
  accountCodes,
  assetError,
  depreciationRun,
  depreciationSchedule,
  disposal,
  monthEnd,
  type DepreciationMethod,
} from "@/lib/accounting-rules"
import { addMonths } from "@/lib/finance-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requireBooks, write } from "./accounts"
import { postEntry, reverseEntryTx } from "./journal"

// Fixed assets: the register, a monthly depreciation run (one voucher per
// month, charged to each asset's cost centre) and disposals. The asset's
// account code (15xx) is kept in `fixed_assets.category`. A purchase posts
// Dr the asset account, Cr Bank.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)
const monthOf = (date: string) => date.slice(0, 7)

const methodEnum = {
  "Straight line": "STRAIGHT_LINE",
  "Reducing balance": "REDUCING_BALANCE",
} as const satisfies Record<DepreciationMethod, string>
const methodLabel = {
  STRAIGHT_LINE: "Straight line",
  REDUCING_BALANCE: "Reducing balance",
} as const satisfies Record<
  (typeof methodEnum)[DepreciationMethod],
  DepreciationMethod
>

export type AssetRow = {
  id: string
  tag: string
  name: string
  /** The asset account's name. */
  category: string
  account: string
  cost: number
  salvage: number
  purchasedOn: string
  method: DepreciationMethod
  lifeMonths?: number
  ratePercent?: number
  costCentre: string
  disposedOn?: string
}

async function loadAssets(db: TenantDb | TenantTx): Promise<AssetRow[]> {
  const [rows, accounts, centres] = await Promise.all([
    db.fixedAsset.findMany({ orderBy: { tag: "asc" } }),
    db.ledgerAccount.findMany({ select: { code: true, name: true } }),
    db.costCentre.findMany({ select: { id: true, code: true } }),
  ])
  const name = new Map(accounts.map((a) => [a.code, a.name]))
  const centre = new Map(centres.map((c) => [c.id, c.code]))
  return rows.map((a) => ({
    id: a.id,
    tag: a.tag,
    name: a.name,
    category: name.get(a.category) ?? a.category,
    account: a.category,
    cost: num(a.cost),
    salvage: num(a.salvage),
    purchasedOn: iso(a.purchasedOn),
    method: methodLabel[a.method],
    ...(a.lifeMonths ? { lifeMonths: a.lifeMonths } : {}),
    ...(a.ratePercent !== null ? { ratePercent: num(a.ratePercent) } : {}),
    costCentre: a.costCentreId ? (centre.get(a.costCentreId) ?? "") : "",
    ...(a.disposedOn ? { disposedOn: iso(a.disposedOn) } : {}),
  }))
}

export async function listAssets(ctx: Context): Promise<AssetRow[]> {
  await requireBooks(ctx)
  return loadAssets(ctx.db)
}

/** The last month a depreciation run was posted for ("" when none). */
async function lastRunMonth(db: TenantDb | TenantTx): Promise<string> {
  const runs = await db.journalEntry.findMany({
    where: { source: "DEPRECIATION", reversedById: null },
    select: { sourceId: true },
  })
  return (
    runs
      .map((r) => r.sourceId ?? "")
      .sort()
      .at(-1) ?? ""
  )
}

/** Assets still on the books during `month` (not disposed before its end). */
const inUse = (assets: AssetRow[], month: string) =>
  assets.filter((a) => !a.disposedOn || a.disposedOn > monthEnd(month))

/** The next month to run: after the last run, else the first month any asset depreciates; never one that hasn't ended. */
export async function nextRunMonth(ctx: Context): Promise<string | null> {
  await requireBooks(ctx)
  const today = campusToday()
  const lastEnded = addMonths(`${monthOf(today)}-01`, -1).slice(0, 7)
  const last = await lastRunMonth(ctx.db)
  if (last) {
    const next = addMonths(`${last}-01`, 1).slice(0, 7)
    return next <= lastEnded ? next : null
  }
  const assets = await loadAssets(ctx.db)
  const first = assets
    .flatMap((a) => depreciationSchedule(a, monthEnd(lastEnded)).slice(0, 1))
    .map((r) => r.month)
    .sort()[0]
  return first ?? null
}

// ---- Adding ----

export const assetSchema = z.object({
  tag: z.string().trim().max(30),
  name: z.string().trim().max(120),
  account: z.string().min(1, "Choose the asset category."),
  costCentre: z.string().trim().optional(),
  cost: z.coerce.number(),
  salvage: z.coerce.number().default(0),
  purchasedOn: z.string(),
  method: z.string(),
  lifeMonths: z.coerce.number().optional(),
  ratePercent: z.coerce.number().optional(),
})

export function saveAssetFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; voucher: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: assetSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "fixed_asset",
        recordId: r.id,
        summary: `Asset ${input.tag} added: ${input.name}, ${input.cost} (${r.voucher})`,
      }),
    },
    async ({ tx }, input) => {
      const tags = (
        await tx.fixedAsset.findMany({ select: { tag: true } })
      ).map((a) => a.tag)
      const problem = assetError(input, tags)
      if (problem) throw new ActionError(problem)
      if (input.purchasedOn > campusToday())
        throw new ActionError("The purchase date cannot be in the future.")
      const account = await tx.ledgerAccount.findFirst({
        where: {
          code: input.account,
          type: "ASSET",
          active: true,
          isBank: false,
          isCash: false,
        },
        select: { code: true },
      })
      if (!account || account.code === accountCodes.accumulatedDepreciation)
        throw new ActionError("Choose a fixed-asset account as the category.")
      const centre = input.costCentre
        ? await tx.costCentre.findFirst({
            where: { code: input.costCentre },
            select: { id: true },
          })
        : null
      if (input.costCentre && !centre)
        throw new ActionError(`Cost centre ${input.costCentre} does not exist.`)
      const straight = input.method === "Straight line"
      const asset = await tx.fixedAsset.create({
        data: {
          tenantId: ctx.tenantId,
          tag: input.tag,
          name: input.name,
          category: account.code,
          cost: input.cost,
          salvage: input.salvage,
          purchasedOn: new Date(input.purchasedOn),
          method: methodEnum[input.method as DepreciationMethod],
          lifeMonths: straight ? input.lifeMonths : null,
          ratePercent: straight ? null : input.ratePercent,
          costCentreId: centre?.id ?? null,
        },
        select: { id: true },
      })
      const posted = await postEntry(tx, ctx, {
        kind: "BPV",
        date: input.purchasedOn,
        narration: `Purchase of ${input.name} (${input.tag})`,
        source: "Manual",
        sourceId: asset.id,
        lines: [
          {
            account: account.code,
            debit: input.cost,
            credit: 0,
            ...(input.costCentre ? { costCentre: input.costCentre } : {}),
          },
          { account: accountCodes.bank, debit: 0, credit: input.cost },
        ],
      })
      return { id: asset.id, voucher: posted.number }
    },
    raw,
  )
}

// ---- Depreciation run ----

export const runSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Choose a month."),
})

export function runDepreciationFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ voucher: string; amount: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: runSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "depreciation",
        recordId: input.month,
        summary: `Depreciation for ${input.month}: ${r.amount} (${r.voucher})`,
      }),
    },
    async ({ tx }, input) => {
      if (monthEnd(input.month) > campusToday())
        throw new ActionError("Depreciation runs once the month has ended.")
      const done = await tx.journalEntry.findFirst({
        where: {
          source: "DEPRECIATION",
          sourceId: input.month,
          reversedById: null,
        },
        select: { number: true },
      })
      if (done)
        throw new ActionError(
          `Depreciation for ${input.month} is already posted (${done.number}).`,
        )
      const entry = depreciationRun(
        inUse(await loadAssets(tx), input.month),
        input.month,
      )
      if (!entry)
        throw new ActionError(`No asset depreciates in ${input.month}.`)
      const posted = await postEntry(tx, ctx, {
        ...entry,
        source: "Depreciation",
        sourceId: input.month,
      })
      return { voucher: posted.number, amount: entry.lines.at(-1)!.credit }
    },
    raw,
  )
}

// ---- Disposal ----

export const disposeSchema = z.object({
  assetId: z.string().min(1),
  date: z.iso.date("Enter the disposal date."),
  salePrice: z.coerce.number().int("Use whole rupees.").min(0).default(0),
})

export function disposeAssetFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ voucher: string; gain: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: disposeSchema,
      audit: (input, r) => ({
        action: "update",
        module: "accounting",
        recordType: "fixed_asset",
        recordId: input.assetId,
        summary: `Asset disposed for ${input.salePrice}: ${r.gain >= 0 ? "gain" : "loss"} ${Math.abs(r.gain)} (${r.voucher})`,
      }),
    },
    async ({ tx }, input) => {
      const asset = (await loadAssets(tx)).find((a) => a.id === input.assetId)
      if (!asset) throw new ActionError("This asset no longer exists.")
      if (asset.disposedOn)
        throw new ActionError(`${asset.tag} is already disposed.`)
      if (input.date < asset.purchasedOn || input.date > campusToday())
        throw new ActionError(
          "The disposal date must be between the purchase date and today.",
        )
      // The books must hold the depreciation the disposal takes back out.
      const before = addMonths(`${monthOf(input.date)}-01`, -1).slice(0, 7)
      const owed = depreciationSchedule(asset, monthEnd(before)).length > 0
      const last = await lastRunMonth(tx)
      if (owed && (!last || last < before))
        throw new ActionError(
          `Run depreciation up to ${before} before disposing of ${asset.tag}.`,
        )
      const d = disposal(
        asset,
        monthEnd(before) < input.date ? monthEnd(before) : input.date,
        input.salePrice,
      )
      const posted = await postEntry(tx, ctx, {
        ...d.entry,
        date: input.date,
        narration: `Disposal of ${asset.name} (${asset.tag})`,
        source: "Manual",
        sourceId: asset.id,
      })
      await tx.fixedAsset.update({
        where: { id: asset.id },
        data: { disposedOn: new Date(input.date) },
      })
      return { voucher: posted.number, gain: d.gain }
    },
    raw,
  )
}

export const deleteAssetSchema = z.object({ id: z.string().min(1) })

/**
 * Deletes an asset entered by mistake: only before any depreciation run has
 * covered it. Its purchase posting is reversed in the books.
 */
export function deleteAssetFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteAssetSchema,
      audit: (input) => ({
        action: "delete",
        module: "accounting",
        recordType: "fixed_asset",
        recordId: input.id,
        summary: "Fixed asset deleted and its purchase posting reversed",
      }),
    },
    async ({ tx }, { id }) => {
      const asset = await tx.fixedAsset.findFirst({
        where: { id },
        select: { id: true, purchasedOn: true, disposedOn: true },
      })
      if (!asset) throw new ActionError("This asset no longer exists.")
      if (asset.disposedOn)
        throw new ActionError("A disposed asset stays on record.")
      const bought = asset.purchasedOn.toISOString().slice(0, 7)
      const depreciated = await tx.journalEntry.count({
        where: {
          source: "DEPRECIATION",
          sourceId: { gte: bought },
          reversedById: null,
        },
      })
      if (depreciated)
        throw new ActionError(
          "Depreciation has already been run on this asset. Dispose of it instead.",
        )
      const posting = await tx.journalEntry.findFirst({
        where: { source: "MANUAL", sourceId: asset.id, reversedById: null },
        orderBy: { postedAt: "asc" },
        select: { id: true },
      })
      if (posting)
        await reverseEntryTx(
          tx,
          ctx,
          posting.id,
          campusToday(),
          "asset deleted",
        )
      await tx.fixedAsset.delete({ where: { id } })
      return { id }
    },
    raw,
  )
}
