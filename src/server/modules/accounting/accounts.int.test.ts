import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import {
  accountCodes,
  financialYearFor,
  standardChart,
} from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  closedUpTo,
  currentYear,
  listAccounts,
  listCostCentres,
  requireChart,
  saveAccountFor,
  saveCostCentreFor,
  setUpStandardChartFor,
} from "./accounts"

describe("chart of accounts", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("starts empty and sets up the standard chart, cost centres and the current year once", async () => {
    expect(await listAccounts(admin)).toEqual([])
    await expect(requireChart(admin.db)).rejects.toThrow(
      "Set up the chart of accounts first.",
    )

    const fy = financialYearFor(campusToday())
    expect(await setUpStandardChartFor(admin)).toEqual({
      ok: true,
      data: { accounts: standardChart.length, costCentres: 5, year: fy.name },
    })
    const accounts = await listAccounts(admin)
    expect(accounts).toHaveLength(standardChart.length)
    expect(accounts.find((a) => a.code === accountCodes.cash)).toMatchObject({
      isCash: true,
      type: "Asset",
      balance: 0,
      used: false,
    })
    expect(accounts.find((a) => a.code === accountCodes.bank)).toMatchObject({
      isBank: true,
    })
    expect(await listCostCentres(admin)).toHaveLength(5)
    expect(await currentYear(admin)).toMatchObject({
      name: fy.name,
      closed: false,
    })
    expect(await closedUpTo(admin.db)).toBe("")

    expect(await setUpStandardChartFor(admin)).toMatchObject({
      ok: false,
      error: "The chart of accounts is already set up.",
    })
  })

  it("adds, renames and switches off accounts, refusing a used code", async () => {
    await setUpStandardChartFor(admin)
    const add = {
      isNew: true,
      code: "4400",
      name: "Exam fee income",
      type: "Income",
    }
    expect(await saveAccountFor(admin, add)).toEqual({
      ok: true,
      data: { code: "4400" },
    })
    expect(await saveAccountFor(admin, add)).toMatchObject({
      ok: false,
      error: "Code 4400 is already used.",
    })
    expect(
      await saveAccountFor(admin, {
        ...add,
        isNew: false,
        name: "Exam income",
        active: false,
      }),
    ).toMatchObject({ ok: true })
    expect(
      (await listAccounts(admin)).find((a) => a.code === "4400"),
    ).toMatchObject({
      name: "Exam income",
      active: false,
    })
  })

  it("keeps the accounts the app posts to switched on, but lets them be renamed", async () => {
    await setUpStandardChartFor(admin)
    const save = (change: object) =>
      saveAccountFor(admin, {
        isNew: false,
        code: "4100",
        name: "Tuition income",
        type: "Income",
        kind: "Ordinary",
        active: true,
        ...change,
      })
    expect(await save({ active: false })).toMatchObject({ ok: false })
    expect(await save({ type: "Expense" })).toMatchObject({ ok: false })
    expect(await save({ kind: "Cash" })).toMatchObject({ ok: false })
    expect(await save({})).toMatchObject({ ok: true })
    expect(
      (await listAccounts(admin)).find((a) => a.code === "4100"),
    ).toMatchObject({ name: "Tuition income", active: true })
  })

  it("adds a cost centre and refuses a duplicate code", async () => {
    await setUpStandardChartFor(admin)
    expect(
      (
        await saveCostCentreFor(admin, {
          code: "lhr",
          name: "Lahore campus",
          kind: "Campus",
        })
      ).ok,
    ).toBe(true)
    expect(
      await saveCostCentreFor(admin, {
        code: "LHR",
        name: "Again",
        kind: "Campus",
      }),
    ).toMatchObject({ ok: false, error: "Code LHR is already used." })
  })

  it("lets HR read the chart but not change it", async () => {
    await setUpStandardChartFor(admin)
    const hr = await buildContext({ authUserId: await makeMember("hr") })
    expect(await listAccounts(hr)).toHaveLength(standardChart.length)
    expect(
      await saveAccountFor(hr, {
        isNew: true,
        code: "4500",
        name: "Other",
        type: "Income",
      }),
    ).toEqual({ ok: false, error: "You don't have permission to do this." })
  })
})
