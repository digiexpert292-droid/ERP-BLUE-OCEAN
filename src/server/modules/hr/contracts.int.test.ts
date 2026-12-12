import { beforeEach, describe, expect, it } from "vitest"
import type { Context } from "@/server/context/context"
import { listContracts, saveContractFor } from "./contracts"
import { hrPeople, hrSelf } from "./people"
import {
  addStaff,
  addStaffWithoutLogin,
  addTrainer,
  hrWorld,
} from "./test-world"

const terms = (userId: string, extra: Record<string, unknown> = {}) => ({
  userId,
  kind: "Permanent",
  designation: "Accounts officer",
  startDate: "2026-01-05",
  payBasis: "Monthly",
  salary: 95000,
  allowances: 8000,
  noticeDays: 30,
  leavePolicy: { annual: 20, casual: 10, sick: 8 },
  bankAccount: "HBL 0012",
  ...extra,
})

describe("people and contracts", () => {
  let admin: Context

  beforeEach(async () => {
    admin = await hrWorld()
  })

  it("lists staff with or without a login, with pay from the latest contract", async () => {
    await addStaffWithoutLogin(admin, "Gul Khan")
    const sara = await addStaff(admin, "Sara Malik")
    const usman = await addTrainer(admin, "Usman Tariq")
    let people = await hrPeople(admin)
    expect(people.map((p) => p.name)).toEqual([
      "Gul Khan",
      "Sara Malik",
      "Usman Tariq",
    ])
    expect(people.find((p) => p.id === usman.userId)).toMatchObject({
      payBasis: "Hourly",
      rate: 2500,
      allowances: 0,
    })

    expect((await saveContractFor(admin, terms(sara.userId))).ok).toBe(true)
    people = await hrPeople(admin)
    expect(people.find((p) => p.id === sara.userId)).toMatchObject({
      salary: 95000,
      allowances: 8000,
      bank: "HBL 0012",
      designation: "Accounts officer",
    })
    expect(await hrSelf(sara.ctx)).toMatchObject({ id: sara.userId })
  })

  it("refuses a fixed-term contract without an end date", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    const r = await saveContractFor(
      admin,
      terms(sara.userId, { kind: "Fixed term" }),
    )
    expect(r).toMatchObject({ ok: false })
    expect(
      await saveContractFor(
        admin,
        terms(sara.userId, { kind: "Fixed term", endDate: "2026-01-01" }),
      ),
    ).toMatchObject({ ok: false })
  })

  it("refuses hourly pay without a rate", async () => {
    const usman = await addTrainer(admin, "Usman Tariq")
    const r = await saveContractFor(
      admin,
      terms(usman.userId, {
        kind: "Visiting",
        payBasis: "Hourly",
        salary: undefined,
      }),
    )
    expect(r).toMatchObject({ ok: false, error: "Hourly pay needs a rate." })
  })

  it("keeps old contracts as history when renewing", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    await saveContractFor(
      admin,
      terms(sara.userId, { kind: "Fixed term", endDate: "2026-06-30" }),
    )
    await saveContractFor(
      admin,
      terms(sara.userId, {
        kind: "Fixed term",
        startDate: "2026-07-01",
        endDate: "2027-06-30",
        salary: 105000,
      }),
    )
    expect(await admin.db.contract.count()).toBe(2)
    const [row] = await listContracts(admin)
    expect(row).toMatchObject({ end: "2027-06-30", salary: 105000 })
  })

  it("lets HR view (Accounts) read but not save", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    const accounts = await addStaff(admin, "Ali Raza", { role: "accounts" })
    await expect(listContracts(accounts.ctx)).rejects.toThrow()
    const hr = await addStaff(admin, "Hina Shah", { role: "hr" })
    expect((await listContracts(hr.ctx)).length).toBe(3)
    expect(
      await saveContractFor(accounts.ctx, terms(sara.userId)),
    ).toMatchObject({ ok: false })
  })
})
