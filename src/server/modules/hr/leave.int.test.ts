import { beforeEach, describe, expect, it } from "vitest"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  applyLeaveFor,
  cancelLeaveFor,
  decideLeaveFor,
  leaveBalances,
  leaveRows,
} from "./leave"
import { addStaff, addTrainer, hrWorld, must, type Person } from "./test-world"

// 2027-03-07 is a Sunday; 2027-03-08 is made a holiday below.
const leave = (extra: Record<string, unknown> = {}) => ({
  type: "Casual",
  from: "2027-03-06",
  to: "2027-03-09",
  reason: "Family event",
  ...extra,
})

describe("leave", () => {
  let admin: Context
  let sara: Person

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    admin = await hrWorld()
    sara = await addStaff(admin, "Sara Malik")
    await prisma.holiday.create({
      data: {
        tenantId: admin.tenantId,
        date: new Date("2027-03-08"),
        name: "Holiday",
      },
    })
  })

  it("counts only working days across a Sunday and a holiday", async () => {
    expect(await applyLeaveFor(sara.ctx, leave())).toMatchObject({
      ok: true,
      data: { days: 2 },
    })
  })

  it("treats an empty cover from the form as no cover", async () => {
    const { id } = must(
      await applyLeaveFor(sara.ctx, leave({ coverUserId: "" })),
    )
    expect(
      await prisma.leaveRequest.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ coverUserId: null })
  })

  it("refuses overlapping leave", async () => {
    must(await applyLeaveFor(sara.ctx, leave()))
    expect(
      await applyLeaveFor(
        sara.ctx,
        leave({ from: "2027-03-09", to: "2027-03-10" }),
      ),
    ).toMatchObject({
      ok: false,
      error: "You already have leave on some of these days.",
    })
  })

  it("refuses leave above the balance, but not unpaid leave", async () => {
    const long = { from: "2027-04-01", to: "2027-04-30" }
    expect(await applyLeaveFor(sara.ctx, leave(long))).toMatchObject({
      ok: false,
    })
    expect(
      await applyLeaveFor(sara.ctx, leave({ ...long, type: "Unpaid" })),
    ).toMatchObject({ ok: true })
  })

  it("refuses deciding twice and a rejection without a note", async () => {
    const { id } = must(await applyLeaveFor(sara.ctx, leave()))
    expect(
      await decideLeaveFor(admin, { id, status: "REJECTED", note: "" }),
    ).toMatchObject({ ok: false })
    expect(
      await decideLeaveFor(admin, { id, status: "APPROVED" }),
    ).toMatchObject({ ok: true })
    expect(
      await decideLeaveFor(admin, { id, status: "APPROVED" }),
    ).toMatchObject({ ok: false, error: "This request is already decided." })
    // A staff member without the "staff" row cannot decide.
    const other = must(
      await applyLeaveFor(
        sara.ctx,
        leave({ from: "2027-05-03", to: "2027-05-03" }),
      ),
    )
    expect(
      await decideLeaveFor(sara.ctx, { id: other.id, status: "APPROVED" }),
    ).toMatchObject({ ok: false })
  })

  it("queues one email after the decision commits, and notifies in the portal", async () => {
    const { id } = must(await applyLeaveFor(sara.ctx, leave()))
    must(await decideLeaveFor(admin, { id, status: "APPROVED" }))
    const mail = await admin.db.outboxMessage.findMany()
    expect(mail.map((m) => [m.channel, m.status, m.to])).toEqual([
      ["EMAIL", "LOGGED", "sara.malik@example.com"],
    ])
    expect(
      await admin.db.notification.count({ where: { userId: sara.userId } }),
    ).toBe(1)
  })

  it("counts approved days this calendar year in the balance", async () => {
    const year = campusToday().slice(0, 4)
    const r = must(
      await applyLeaveFor(
        sara.ctx,
        leave({ type: "Sick", from: `${year}-01-12`, to: `${year}-01-13` }),
      ),
    )
    let sick = (await leaveBalances(sara.ctx)).find((x) => x.type === "Sick")
    expect(sick).toMatchObject({ pending: r.days, taken: 0, left: 8 })
    must(await decideLeaveFor(admin, { id: r.id, status: "APPROVED" }))
    sick = (await leaveBalances(sara.ctx)).find((x) => x.type === "Sick")
    expect(sick).toMatchObject({ pending: 0, taken: r.days, left: 8 - r.days })
  })

  it("stops HR from deciding their own leave", async () => {
    const hina = await addStaff(admin, "Hina Shah", { role: "hr" })
    const { id } = must(await applyLeaveFor(hina.ctx, leave()))
    expect(
      await decideLeaveFor(hina.ctx, { id, status: "APPROVED" }),
    ).toMatchObject({ ok: false, error: expect.stringContaining("your own") })
    must(await decideLeaveFor(admin, { id, status: "APPROVED" }))
  })

  it("lets the requester cancel pending leave only", async () => {
    const { id } = must(await applyLeaveFor(sara.ctx, leave()))
    const ali = await addStaff(admin, "Ali Raza")
    expect(await cancelLeaveFor(ali.ctx, { id })).toMatchObject({ ok: false })
    expect(await cancelLeaveFor(sara.ctx, { id })).toMatchObject({ ok: true })
    expect(await cancelLeaveFor(sara.ctx, { id })).toMatchObject({ ok: false })
  })

  it("never shows a trainer another person's leave", async () => {
    must(await applyLeaveFor(sara.ctx, leave()))
    const usman = await addTrainer(admin, "Usman Tariq")
    expect(await leaveRows(usman.ctx)).toEqual([])
    const theirs = await leaveBalances(usman.ctx, sara.userId)
    expect(theirs.find((x) => x.type === "Casual")?.pending).toBe(0)
    expect((await leaveRows(admin)).map((r) => r.name)).toEqual(["Sara Malik"])
  })
})
