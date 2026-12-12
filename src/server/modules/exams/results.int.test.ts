import { beforeEach, describe, expect, it } from "vitest"
import { finalScore, gradeFor } from "@/lib/exam-rules"
import { addDays, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createRoomFor } from "@/server/modules/academics/rooms"
import { sendMarksFor } from "@/server/modules/lms/marks"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import { saveExamFor } from "./exams"
import { saveGradeRulesFor } from "./grades"
import { examMarkSheets, saveExamMarksFor } from "./marks"
import {
  approveResultsFor,
  publishResultsFor,
  resultSheet,
  returnResultsFor,
  sendResultsFor,
} from "./results"

describe("exam marks and result sheets", () => {
  let world: LmsWorld
  let examId: string
  let ayesha: string
  let bilal: string

  beforeEach(async () => {
    world = await lmsWorld()
    // Exams sat today need batches that are already running.
    await prisma.batch.updateMany({
      data: { startDate: new Date(`${addDays(campusToday(), -60)}T00:00:00Z`) },
    })
    ayesha = (await signInStudent(world, 1)).id
    bilal = (await signInStudent(world, 2)).id
    const room = await createRoomFor(world.admin, {
      name: "Hall A",
      type: "Physical",
      capacity: 30,
      location: "Main campus",
    })
    if (!room.ok) throw new Error(room.error)
    const exam = await saveExamFor(world.admin, {
      batchId: world.batchId,
      unit: UNIT_1,
      type: "Written",
      date: campusToday(),
      start: "00:00",
      end: "00:30",
      roomId: room.data.id,
      invigilatorIds: [world.admin.viewer!.membershipId],
      maxMarks: 50,
      weight: 40,
    })
    if (!exam.ok) throw new Error(exam.error)
    examId = exam.data.id
  })

  const approveCoursework = async () => {
    const r = await sendMarksFor(world.admin, {
      batchId: world.batchId,
      unit: UNIT_1,
      rows: [
        { studentId: ayesha, score: 70, feedback: "" },
        { studentId: bilal, score: 40, feedback: "" },
      ],
    })
    if (!r.ok) throw new Error(r.error)
  }

  const rows = (a: number | null, b: number | null, bAbsent = false) => ({
    examId,
    rows: [
      { studentId: ayesha, marks: a, absent: false },
      { studentId: bilal, marks: b, absent: bAbsent },
    ],
  })

  const send = (ctx: Context = world.admin, a = 45, b: number | null = null) =>
    sendResultsFor(ctx, rows(a, b, b === null))

  describe("marks", () => {
    it("refuses marks above the maximum and for other students", async () => {
      expect(await saveExamMarksFor(world.admin, rows(51, 20))).toMatchObject({
        ok: false,
        error: "Marks go up to 50.",
      })
      const other = await signInStudent(world, 3, world.otherBatchId)
      expect(
        await saveExamMarksFor(world.admin, {
          examId,
          rows: [{ studentId: other.id, marks: 10, absent: false }],
        }),
      ).toMatchObject({ ok: false })
      expect(await saveExamMarksFor(world.admin, rows(-1, 2))).toMatchObject({
        ok: false,
      })
    })

    it("shows coursework only once the unit marks are approved", async () => {
      await saveExamMarksFor(world.admin, rows(40, null))
      let [sheet] = (await examMarkSheets(world.admin)).sheets
      expect(sheet).toMatchObject({
        courseworkReady: false,
        sheetStatus: "Draft",
      })
      expect(sheet!.rows.find((r) => r.studentId === ayesha)).toMatchObject({
        coursework: null,
        marks: 40,
      })
      await approveCoursework()
      ;[sheet] = (await examMarkSheets(world.admin)).sheets
      expect(sheet!.rows.find((r) => r.studentId === ayesha)!.coursework).toBe(
        70,
      )
    })

    it("refuses a trainer with marking switched off", async () => {
      const trainer = await signInTrainer(world, { "marks.edit": false })
      expect(await saveExamMarksFor(trainer, rows(40, 30))).toMatchObject({
        ok: false,
      })
    })
  })

  describe("result sheets", () => {
    it("needs approved coursework and every mark before sending", async () => {
      expect(await send()).toMatchObject({
        ok: false,
        error: expect.stringContaining("Approve the"),
      })
      await approveCoursework()
      expect(
        await sendResultsFor(world.admin, rows(45, null, false)),
      ).toMatchObject({
        ok: false,
        error: expect.stringContaining("still need"),
      })
    })

    it("builds results with finalScore and the grade rules", async () => {
      await approveCoursework()
      const r = await send(world.admin, 45, null)
      expect(r).toMatchObject({ ok: true, data: { status: "Approved" } })
      const view = (await resultSheet(world.admin, r.ok ? r.data.id : ""))!
      const a = view.rows.find((x) => x.studentId === ayesha)!
      expect(a).toMatchObject({ coursework: 70, exam: 90 })
      expect(a.final).toBe(finalScore(70, 90, 40))
      expect(a.grade).toBe(gradeFor(a.final).grade)
      const b = view.rows.find((x) => x.studentId === bilal)!
      expect(b).toMatchObject({ exam: null, final: finalScore(40, null, 40) })
      expect(b.passing).toBe(false)
    })

    it("sends a trainer's sheet for approval and locks the marks", async () => {
      await approveCoursework()
      const trainer = await signInTrainer(world)
      const r = await send(trainer, 40, 30)
      expect(r).toMatchObject({
        ok: true,
        data: { status: "Pending approval" },
      })
      expect(await saveExamMarksFor(trainer, rows(41, 30))).toMatchObject({
        ok: false,
        error: expect.stringContaining("locked"),
      })
      const sheetId = r.ok ? r.data.id : ""
      expect(await publishResultsFor(world.admin, { sheetId })).toMatchObject({
        ok: false,
      })
      expect(
        await returnResultsFor(world.admin, { sheetId, note: "" }),
      ).toMatchObject({ ok: false })
      expect(
        await returnResultsFor(world.admin, {
          sheetId,
          note: "Recheck Bilal's paper.",
        }),
      ).toMatchObject({ ok: true })
      expect(await saveExamMarksFor(trainer, rows(41, 30))).toMatchObject({
        ok: true,
      })
    })

    it("lets only the desk or a trainer with the switch publish", async () => {
      await approveCoursework()
      const trainer = await signInTrainer(world)
      const sent = await send(trainer, 40, 30)
      const sheetId = sent.ok ? sent.data.id : ""
      expect(await approveResultsFor(world.admin, { sheetId })).toMatchObject({
        ok: true,
      })
      expect(await publishResultsFor(trainer, { sheetId })).toMatchObject({
        ok: false,
      })
      expect(await publishResultsFor(world.admin, { sheetId })).toMatchObject({
        ok: true,
      })
    })

    it("keeps published grades when the grade rules change", async () => {
      await approveCoursework()
      const r = await send(world.admin, 45, null)
      const sheetId = r.ok ? r.data.id : ""
      await publishResultsFor(world.admin, { sheetId })
      const before = (await resultSheet(world.admin, sheetId))!.rows.map(
        (x) => x.grade,
      )
      await saveGradeRulesFor(world.admin, {
        rules: [
          { grade: "Top", min: 90, passing: true },
          { grade: "Fail", min: 0, passing: false },
        ],
      })
      expect(
        (await resultSheet(world.admin, sheetId))!.rows.map((x) => x.grade),
      ).toEqual(before)
      expect(
        await saveExamMarksFor(world.admin, rows(10, null, true)),
      ).toMatchObject({ ok: false })
    })
  })
})
