import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes } from "@/lib/accounting-rules"
import { addDays, campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import {
  deleteAccountFor,
  deleteCostCentreFor,
  listAccounts,
  saveAccountFor,
  saveCostCentreFor,
  setUpStandardChartFor,
} from "./accounts"
import { deleteAssetFor, saveAssetFor } from "./assets"
import { listEntries } from "./journal"
import {
  deleteBillFor,
  deleteVendorFor,
  listBills,
  payBillFor,
  recordBillFor,
  saveVendorFor,
} from "./payables"

const today = campusToday()
const marketing = accountCodes.expenseFor("Marketing")

describe("deleting accounting records", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
  })

  const balance = async (code: string) =>
    (await listAccounts(admin)).find((a) => a.code === code)?.balance

  it("deletes an unused account but never the app's own", async () => {
    await saveAccountFor(admin, {
      isNew: true,
      code: "4400",
      name: "Exam fee income",
      type: "Income",
    })
    expect(await deleteAccountFor(admin, { code: "4400" })).toMatchObject({
      ok: true,
    })
    expect((await listAccounts(admin)).some((a) => a.code === "4400")).toBe(
      false,
    )
    const own = await deleteAccountFor(admin, { code: accountCodes.cash })
    expect(!own.ok && own.error).toMatch(/can't be deleted/)
  })

  it("deletes an unused cost centre only", async () => {
    const c = await saveCostCentreFor(admin, {
      code: "TMP",
      name: "Temporary",
      kind: "Department",
    })
    if (!c.ok) throw new Error(c.error)
    expect(await deleteCostCentreFor(admin, { id: c.data.id })).toMatchObject({
      ok: true,
    })
  })

  it("deletes an unpaid bill with its posting reversed, then the vendor", async () => {
    const v = await saveVendorFor(admin, { name: "Al-Noor Printers" })
    if (!v.ok) throw new Error(v.error)
    const b = await recordBillFor(admin, {
      vendorId: v.data.id,
      number: "ANP-1",
      date: addDays(today, -5),
      due: addDays(today, 10),
      amount: 50000,
      account: marketing,
    })
    if (!b.ok) throw new Error(b.error)

    const busy = await deleteVendorFor(admin, { id: v.data.id })
    expect(!busy.ok && busy.error).toMatch(/has bills/)

    expect(await deleteBillFor(admin, { id: b.data.id })).toMatchObject({
      ok: true,
    })
    expect(await listBills(admin)).toEqual([])
    expect(await balance(accountCodes.payables)).toBe(0)
    expect((await listEntries(admin)).length).toBe(2)
    expect(await deleteVendorFor(admin, { id: v.data.id })).toMatchObject({
      ok: true,
    })
  })

  it("keeps a bill that is partly paid", async () => {
    const v = await saveVendorFor(admin, { name: "K-Electric" })
    if (!v.ok) throw new Error(v.error)
    const b = await recordBillFor(admin, {
      vendorId: v.data.id,
      number: "KE-9",
      date: addDays(today, -5),
      due: addDays(today, 10),
      amount: 20000,
      account: marketing,
    })
    if (!b.ok) throw new Error(b.error)
    await payBillFor(admin, {
      billId: b.data.id,
      amount: 5000,
      method: "Cheque",
      date: today,
    })
    const r = await deleteBillFor(admin, { id: b.data.id })
    expect(!r.ok && r.error).toMatch(/already paid/)
  })

  it("deletes an asset before any depreciation, reversing its purchase", async () => {
    const a = await saveAssetFor(admin, {
      tag: "FA-9",
      name: "Printer",
      account: "1510",
      cost: 60000,
      salvage: 0,
      purchasedOn: today,
      method: "Straight line",
      lifeMonths: 24,
    })
    if (!a.ok) throw new Error(a.error)
    expect(await deleteAssetFor(admin, { id: a.data.id })).toMatchObject({
      ok: true,
    })
    expect(await balance("1510")).toBe(0)
  })
})
