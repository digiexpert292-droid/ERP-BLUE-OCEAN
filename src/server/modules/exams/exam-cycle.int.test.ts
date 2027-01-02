import { beforeEach, describe, expect, it } from "vitest"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { addDays, campusToday } from "@/lib/time"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import { createRoomFor } from "@/server/modules/academics/rooms"
import { issueCertificatesFor } from "@/server/modules/certificates/issue"
import {
  cancelCertificateFor,
  certificateDetail,
  myCertificates,
  reissueCertificateFor,
} from "@/server/modules/certificates/register"
import { saveTemplateFor } from "@/server/modules/certificates/templates"
import { sendMarksFor } from "@/server/modules/lms/marks"
import { cancelExamFor, examDetail, listExams, saveExamFor } from "./exams"
import { saveGradeRulesFor } from "./grades"
import { examMarkSheets, saveExamMarksFor } from "./marks"
import {
  approveResultsFor,
  publishResultsFor,
  resultSheet,
  returnResultsFor,
  sendResultsFor,
} from "./results"
import { academicReport, unitResultsExport } from "./stats"
import { myResults, transcript, transcriptRows } from "./transcripts"

// The whole way of an exam: scheduled, moved, marked, published, corrected,
// sat again, and certified — with two courses for one student.

const today = campusToday()
const d = (n: number) => new Date(`${addDays(today, n)}T00:00:00Z`)

function must<T>(r: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

describe("exam cycle", () => {
  let w: LmsWorld
  let trainer: Context
  let a: { id: string; ctx: Context }
  let b: { id: string; ctx: Context }
  let room: string

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    w = await lmsWorld()
    trainer = await signInTrainer(w, { "results.publish": true })
    a = await signInStudent(w, 1)
    b = await signInStudent(w, 2)
    await prisma.batch.updateMany({
      data: { startDate: d(-60), endDate: d(200) },
    })
    await prisma.enrolment.updateMany({ data: { enrolledOn: d(-50) } })
    room = must(
      await createRoomFor(w.admin, {
        name: "Hall",
        type: "Physical",
        capacity: 30,
        location: "x",
      }),
    ).id
    await prisma.notification.deleteMany({})
  })

  const input = (unit: string, over: Record<string, unknown> = {}) => ({
    batchId: w.batchId,
    unit,
    type: "Written",
    date: today,
    start: unit === UNIT_1 ? "00:00" : "01:00",
    end: unit === UNIT_1 ? "00:30" : "01:30",
    roomId: room,
    invigilatorIds: [trainer.viewer!.membershipId],
    ...over,
  })

  const told = async (ctx: Context) =>
    (
      await prisma.notification.findMany({
        where: { userId: ctx.viewer!.membershipId },
        orderBy: { createdAt: "asc" },
      })
    ).map((n) => [n.title, n.link] as const)

  const rows = (x: number, y: number) => [
    { studentId: a.id, marks: x, absent: false },
    { studentId: b.id, marks: y, absent: false },
  ]
  const coursework = async (unit: string, x = 70, y = 20) =>
    must(
      await sendMarksFor(w.admin, {
        batchId: w.batchId,
        unit,
        rows: [
          { studentId: a.id, score: x, feedback: "" },
          { studentId: b.id, score: y, feedback: "" },
        ],
      }),
    )

  /** Student 1 passes the unit (70%), student 2 does not (20%). */
  async function publish(unit: string) {
    const exam = must(await saveExamFor(w.admin, input(unit))).id
    await coursework(unit)
    const sheet = must(
      await sendResultsFor(w.admin, { examId: exam, rows: rows(70, 20) }),
    ).id
    must(await publishResultsFor(w.admin, { sheetId: sheet }))
    return { exam, sheet }
  }

  const template = (over: Record<string, unknown> = {}) =>
    saveTemplateFor(w.admin, {
      name: "HNC template",
      heading: "Old heading",
      body: "{{student_name}} completed {{course}} with {{award}}.",
      accent: "navy",
      signatories: [{ name: "Old Principal", role: "Principal" }],
      showQr: true,
      needResults: true,
      needAttendance: false,
      needFees: false,
      active: true,
      ...over,
    }).then(must)

  it("tells candidates and invigilators of a new, moved and cancelled exam", async () => {
    const { id } = must(
      await saveExamFor(w.admin, input(UNIT_1, { date: addDays(today, 10) })),
    )
    const change = input(UNIT_1, { id, date: addDays(today, 12) })
    must(await saveExamFor(w.admin, change))
    // Nothing they need to know changed: no notice.
    must(await saveExamFor(w.admin, { ...change, maxMarks: 50, weight: 60 }))
    expect(await examDetail(w.admin, id)).toMatchObject({
      maxMarks: 50,
      weight: 60,
    })
    must(await cancelExamFor(w.admin, { id, reason: "Hall is busy" }))
    const exam = `C1 ${UNIT_1} exam`
    expect(await told(a.ctx)).toEqual([
      [`${exam} scheduled`, "/student/results"],
      [`${exam} moved`, "/student/results"],
      [`${exam} cancelled`, "/student/results"],
    ])
    expect((await told(trainer)).map(([, link]) => link)).toEqual(
      Array(3).fill(`/trainer/exams/${id}`),
    )
  })

  it("refuses a room too small for the candidates, and marks before the day", async () => {
    const tiny = must(
      await createRoomFor(w.admin, {
        name: "Tiny",
        type: "Physical",
        capacity: 1,
        location: "x",
      }),
    ).id
    expect(
      await saveExamFor(w.admin, input(UNIT_1, { roomId: tiny })),
    ).toMatchObject({
      ok: false,
      error: "Tiny seats 1, but 2 students sit this exam.",
    })
    const { id } = must(
      await saveExamFor(w.admin, input(UNIT_1, { date: addDays(today, 3) })),
    )
    expect(
      (await saveExamMarksFor(trainer, { examId: id, rows: rows(1, 1) })).ok,
    ).toBe(false)
  })

  it("keeps the coordinator and the trainer told on the way to approval", async () => {
    const exam = must(await saveExamFor(w.admin, input(UNIT_1))).id
    await coursework(UNIT_1)
    await prisma.notification.deleteMany({})
    const send = () =>
      sendResultsFor(trainer, { examId: exam, rows: rows(70, 20) })
    const sheetId = must(await send()).id
    expect((await told(w.admin)).at(-1)?.[1]).toBe(
      `/admin/exams/results/${sheetId}`,
    )
    must(await returnResultsFor(w.admin, { sheetId, note: "Check student 2" }))
    expect((await told(trainer)).at(-1)).toEqual([
      expect.stringContaining("returned to you"),
      "/trainer/exams/marks",
    ])
    must(await send())
    must(await approveResultsFor(w.admin, { sheetId }))
    expect((await told(trainer)).at(-1)?.[1]).toBe(
      `/trainer/exams/results/${sheetId}`,
    )
  })

  it("takes published results back to correct them", async () => {
    const { exam, sheet } = await publish(UNIT_1)
    must(
      await returnResultsFor(w.admin, { sheetId: sheet, note: "Wrong mark" }),
    )
    expect((await myResults(a.ctx))[0]!.results).toHaveLength(0)
    must(await sendResultsFor(w.admin, { examId: exam, rows: rows(90, 20) }))
    must(await publishResultsFor(w.admin, { sheetId: sheet }))
    expect((await myResults(a.ctx))[0]!.results[0]).toMatchObject({
      exam: 90,
      passing: true,
    })
  })

  it("lets only those who failed sit a resit, and the pass counts", async () => {
    const { sheet } = await publish(UNIT_1)
    expect(await resultSheet(w.admin, sheet)).toMatchObject({ resitFor: 1 })
    const again = input(UNIT_1, { start: "02:00", end: "02:30" })
    expect((await saveExamFor(w.admin, again)).ok).toBe(false)
    await prisma.notification.deleteMany({})
    const exam = must(await saveExamFor(w.admin, { ...again, resit: true })).id
    expect(await told(a.ctx)).toEqual([])
    expect(await told(b.ctx)).toHaveLength(1)
    // With a resit planned the first results stay as they are.
    expect(
      (await returnResultsFor(w.admin, { sheetId: sheet, note: "Change it" }))
        .ok,
    ).toBe(false)
    expect((await listExams(w.admin)).find((e) => e.id === exam)).toMatchObject(
      { attempt: 2, candidates: 1 },
    )
    const entry = (await examMarkSheets(w.admin)).sheets.find(
      (s) => s.examId === exam,
    )!
    expect(entry.rows.map((r) => r.studentId)).toEqual([b.id])
    const second = must(
      await sendResultsFor(w.admin, {
        examId: exam,
        rows: [{ studentId: b.id, marks: 95, absent: false }],
      }),
    ).id
    must(await publishResultsFor(w.admin, { sheetId: second }))
    expect((await myResults(b.ctx))[0]!.results).toMatchObject([
      { unit: UNIT_1, attempt: 2, passing: true },
    ])
    expect(await resultSheet(w.admin, sheet)).toMatchObject({ resitFor: 0 })
    expect(await unitResultsExport(w.admin)).toHaveLength(3)
    expect((await academicReport(w.admin)).sheets).toHaveLength(2)
    expect(
      (await academicReport(w.admin, { from: addDays(today, 1) })).sheets,
    ).toHaveLength(0)
    expect(
      (await academicReport(w.admin, { batchId: w.otherBatchId, to: today }))
        .sheets,
    ).toHaveLength(0)
  })

  it("keeps old passes when grades are renamed", async () => {
    await publish(UNIT_1)
    must(
      await saveGradeRulesFor(w.admin, {
        rules: [
          { grade: "A", min: 65, passing: true },
          { grade: "Fail", min: 0, passing: false },
        ],
      }),
    )
    expect((await transcript(w.admin, a.id))!.award.passedUnits).toBe(1)
  })

  it("keeps two courses of one student apart, each with its certificate", async () => {
    await publish(UNIT_1)
    await publish(UNIT_2)
    await prisma.enrolment.create({
      data: {
        tenantId: w.admin.tenantId,
        studentId: a.id,
        batchId: w.otherBatchId,
        enrolledOn: d(-1),
      },
    })
    // Business is the latest course and has no results yet.
    const business = (await transcript(w.admin, a.id))!
    expect(business).toMatchObject({ course: "HNC Business", results: [] })
    expect(business.courses).toHaveLength(2)
    expect(
      (await transcript(w.admin, a.id, w.computing))!.award.passedUnits,
    ).toBe(2)
    expect(
      (await transcriptRows(w.admin)).find((r) => r.id === a.id)?.units,
    ).toBe("0 / 2")
    expect((await myResults(a.ctx)).map((c) => c.course)).toEqual([
      "HNC Business",
      "HNC Computing",
    ])

    const { id } = await template()
    const issue = (batchId: string) =>
      issueCertificatesFor(w.admin, {
        templateId: id,
        batchId,
        studentIds: [a.id],
      }).then(must)
    expect((await issue(w.otherBatchId)).issued).toEqual([])
    await prisma.notification.deleteMany({})
    const [first] = (await issue(w.batchId)).issued
    expect(await prisma.certificate.findMany()).toMatchObject([
      { number: first!.number, course: "HNC Computing" },
    ])
    expect(await told(a.ctx)).toEqual([
      ["Certificate issued: HNC Computing", "/student/certificates"],
    ])
    expect((await issue(w.batchId)).issued).toEqual([])
    // The other course can have one from the same template.
    await template({ id, needResults: false })
    expect((await issue(w.otherBatchId)).issued).toHaveLength(1)

    // A later change to the template leaves the printed one alone.
    await template({
      id,
      heading: "New heading",
      signatories: [{ name: "New Principal", role: "Principal" }],
    })
    expect(
      (await certificateDetail(w.admin, first!.number))!.template,
    ).toMatchObject({
      heading: "Old heading",
      signatories: [{ name: "Old Principal" }],
    })
    const copy = must(
      await reissueCertificateFor(w.admin, {
        number: first!.number,
        reason: "Name corrected",
      }),
    ).number
    expect((await certificateDetail(w.admin, copy))!.template.heading).toBe(
      "New heading",
    )
    must(
      await cancelCertificateFor(w.admin, { number: copy, reason: "Mistake" }),
    )
    expect((await told(a.ctx)).map(([title]) => title)).toEqual([
      "Certificate issued: HNC Computing",
      "Certificate issued: HNC Business",
      "Certificate re-issued: HNC Computing",
      "Certificate cancelled: HNC Computing",
    ])
    await prisma.enrolment.updateMany({
      where: { studentId: a.id },
      data: { status: "CANCELLED" },
    })
    // Someone who left still has the valid one.
    expect((await myCertificates(a.ctx))[0]!.certificates.length).toBe(1)
  })
})
