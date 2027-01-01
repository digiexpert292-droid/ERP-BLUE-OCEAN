import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import {
  accountCodes,
  depreciationSchedule,
  financialYearFor,
} from "@/lib/accounting-rules"
import { addMonths } from "@/lib/finance-rules"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { listAccounts, setUpStandardChartFor } from "./accounts"
import { listEntries, reverseEntryFor } from "./journal"
import {
  disposeAssetFor,
  listAssets,
  nextRunMonth,
  runDepreciationFor,
  saveAssetFor,
} from "./assets"

const today = campusToday()
// Bought on the 1st of the financial year's first month: depreciation starts that month.
const bought = financialYearFor(today).startsOn
const firstMonth = bought.slice(0, 7)
const lastEnded = addMonths(`${today.slice(0, 7)}-01`, -1).slice(0, 7)
const monthsBetween = (from: string, to: string) => {
  const out: string[] = []
  for (let m = from; m <= to; m = addMonths(`${m}-01`, 1).slice(0, 7))
    out.push(m)
  return out
}

describe("fixed assets", () => {
  let admin: Context
  let assetId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
    // 120,000 of laptops over 12 months: 10,000 a month.
    const a = await saveAssetFor(admin, {
      tag: "FA-001",
      name: "Lab laptops",
      account: "1510",
      costCentre: "ACA",
      cost: 120000,
      salvage: 0,
      purchasedOn: bought,
      method: "Straight line",
      lifeMonths: 12,
    })
    if (!a.ok) throw new Error(a.error)
    assetId = a.data.id
  })

  const balance = async (code: string) =>
    (await listAccounts(admin)).find((a) => a.code === code)?.balance

  it("posts the purchase and a monthly run that matches the schedule, once per month", async () => {
    expect(await balance("1510")).toBe(120000)
    expect(await nextRunMonth(admin)).toBe(firstMonth)
    const [asset] = await listAssets(admin)
    const charge = depreciationSchedule(asset!, today)[0]!.charge
    expect(
      await runDepreciationFor(admin, { month: firstMonth }),
    ).toMatchObject({
      ok: true,
      data: { amount: charge },
    })
    expect(charge).toBe(10000)
    expect(
      await runDepreciationFor(admin, { month: firstMonth }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("already posted"),
    })
    expect(
      await runDepreciationFor(admin, { month: today.slice(0, 7) }),
    ).toMatchObject({
      ok: false,
      error: "Depreciation runs once the month has ended.",
    })
    expect(await balance(accountCodes.depreciation)).toBe(10000)
  })

  it("lets the last run be reversed and run again, but not an asset's purchase", async () => {
    const second = addMonths(`${firstMonth}-01`, 1).slice(0, 7)
    for (const month of [firstMonth, second])
      expect(await runDepreciationFor(admin, { month })).toMatchObject({
        ok: true,
      })
    const undo = (entryId: string) =>
      reverseEntryFor(admin, { entryId, date: today, reason: "Wrong asset" })
    const entries = await listEntries(admin)
    const runOf = (month: string) =>
      entries.find((e) => e.source === "Depreciation" && e.sourceId === month)!
    expect(await undo(runOf(firstMonth).id)).toMatchObject({
      ok: false,
      error: expect.stringContaining("later depreciation runs first"),
    })
    expect(await undo(runOf(second).id)).toMatchObject({ ok: true })
    expect(await balance(accountCodes.depreciation)).toBe(10000)
    expect(await nextRunMonth(admin)).toBe(second)
    expect(await runDepreciationFor(admin, { month: second })).toMatchObject({
      ok: true,
    })
    expect(
      await undo(entries.find((e) => e.sourceId === assetId)!.id),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("fixed asset"),
    })
  })

  it("refuses a disposal before depreciation is run, then posts the gain above book value", async () => {
    const months = monthsBetween(firstMonth, lastEnded)
    if (months.length > 0)
      expect(
        await disposeAssetFor(admin, {
          assetId,
          date: today,
          salePrice: 150000,
        }),
      ).toMatchObject({
        ok: false,
        error: expect.stringContaining("Run depreciation up to"),
      })
    for (const m of months) await runDepreciationFor(admin, { month: m })
    const bookValue = 120000 - 10000 * months.length
    const r = await disposeAssetFor(admin, {
      assetId,
      date: today,
      salePrice: bookValue + 10000,
    })
    expect(r).toMatchObject({ ok: true, data: { gain: 10000 } })
    expect(await balance(accountCodes.gainOnDisposal)).toBe(10000)
    expect(await balance("1510")).toBe(0)
    expect(await balance(accountCodes.accumulatedDepreciation)).toBe(0)
    expect((await listAssets(admin))[0]?.disposedOn).toBe(today)
  })

  it("refuses a used tag and a non-asset category", async () => {
    expect(
      await saveAssetFor(admin, {
        tag: "FA-001",
        name: "Again",
        account: "1510",
        cost: 1000,
        purchasedOn: bought,
        method: "Straight line",
        lifeMonths: 12,
      }),
    ).toMatchObject({ ok: false, error: "Tag FA-001 is already used." })
    expect(
      await saveAssetFor(admin, {
        tag: "FA-002",
        name: "Cash",
        account: accountCodes.cash,
        cost: 1000,
        purchasedOn: bought,
        method: "Straight line",
        lifeMonths: 12,
      }),
    ).toMatchObject({
      ok: false,
      error: "Choose a fixed-asset account as the category.",
    })
  })
})
