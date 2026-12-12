import { beforeEach, describe, expect, it } from "vitest"
import { campusInstant, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { parseKey } from "@/server/storage/rules"
import { checkInFor } from "./attendance"
import {
  canReadStaffFile,
  deskHr,
  hrHome,
  staffDocuments,
  uploadStaffDocumentFor,
} from "./home"
import { applyLeaveFor, decideLeaveFor } from "./leave"
import { approvePayrollFor, preparePayrollFor } from "./payroll"
import { addStaff, addTrainer, hrWorld, must, type Person } from "./test-world"

describe("HR home and documents", () => {
  let admin: Context
  let sara: Person

  beforeEach(async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    admin = await hrWorld()
    sara = await addStaff(admin, "Sara Malik")
  })

  it("counts only pending leave and Draft runs in the inbox", async () => {
    const year = Number(campusToday().slice(0, 4)) + 1
    const a = must(
      await applyLeaveFor(sara.ctx, {
        type: "Casual",
        from: `${year}-02-01`,
        to: `${year}-02-01`,
        reason: "Errand",
      }),
    )
    must(
      await applyLeaveFor(sara.ctx, {
        type: "Casual",
        from: `${year}-02-03`,
        to: `${year}-02-03`,
        reason: "Errand",
      }),
    )
    must(await decideLeaveFor(admin, { id: a.id, status: "APPROVED" }))
    must(await preparePayrollFor(admin, { month: "2026-10" }))
    must(await preparePayrollFor(admin, { month: "2026-11" }))
    must(await approvePayrollFor(admin, { month: "2026-10" }))

    const desk = await deskHr(admin)
    expect(desk.find((d) => d.label === "Leave requests")?.count).toBe(1)
    expect(desk.find((d) => d.label === "Payroll to approve")?.count).toBe(1)
    // No "staff" permission: nothing shows.
    expect(await deskHr(sara.ctx)).toEqual([])
  })

  it("matches the home counts to the attendance and leave rows", async () => {
    const ali = await addStaff(admin, "Ali Raza")
    await addTrainer(admin, "Usman Tariq")
    const today = campusToday()
    must(await checkInFor(sara.ctx, campusInstant(today, "08:50")))
    // Today may be a Sunday, when no leave can be taken.
    const r = await applyLeaveFor(ali.ctx, {
      type: "Unpaid",
      from: today,
      to: today,
      reason: "Personal",
    })
    const leave = r.ok ? r.data : null
    if (leave)
      must(await decideLeaveFor(admin, { id: leave.id, status: "APPROVED" }))
    const home = await hrHome(admin)
    expect(home).toMatchObject({
      headcount: 3,
      staff: 2,
      trainers: 1,
      presentToday: await admin.db.staffAttendance.count(),
      onLeaveToday: leave ? 1 : 0,
      pendingLeave: 0,
    })
  })

  it("lets the owner and HR read a staff document, but not another trainer", async () => {
    const key = `tenant/${admin.tenantId}/staff-document/a1b2c3d4e5f6-cnic.pdf`
    must(
      await uploadStaffDocumentFor(admin, {
        staffId: sara.recordId,
        title: "CNIC copy",
        fileKey: key,
      }),
    )
    expect((await staffDocuments(admin)).map((d) => d.title)).toEqual([
      "CNIC copy",
    ])
    const file = parseKey(key)!
    const usman = await addTrainer(admin, "Usman Tariq")
    expect(await canReadStaffFile(usman.ctx, file)).toBe(false)
    expect(await canReadStaffFile(sara.ctx, file)).toBe(true)
    expect(await canReadStaffFile(admin, file)).toBe(true)
    expect(
      await uploadStaffDocumentFor(sara.ctx, {
        staffId: sara.recordId,
        title: "Degree",
        fileKey: key,
      }),
    ).toMatchObject({ ok: false })
    expect(await prisma.document.count()).toBe(1)
  })
})
