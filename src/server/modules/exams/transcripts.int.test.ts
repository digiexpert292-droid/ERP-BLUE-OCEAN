import { beforeEach, describe, expect, it } from "vitest"
import { averageScore } from "@/lib/exam-rules"
import { addDays, campusToday } from "@/lib/time"
import { buildContext } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createRoomFor } from "@/server/modules/academics/rooms"
import { sendMarksFor } from "@/server/modules/lms/marks"
import { makeMember } from "@/test/factories"
import {
  lmsWorld,
  signInStudent,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import { saveExamFor } from "./exams"
import { publishResultsFor, sendResultsFor } from "./results"
import { myResults, studentResults, transcript } from "./transcripts"

describe("student results and transcripts", () => {
  let world: LmsWorld
  let roomId: string
  let ayesha: { id: string; ctx: Awaited<ReturnType<typeof buildContext>> }
  let bilal: { id: string; ctx: Awaited<ReturnType<typeof buildContext>> }

  beforeEach(async () => {
    world = await lmsWorld()
    await prisma.batch.updateMany({
      data: { startDate: new Date(`${addDays(campusToday(), -60)}T00:00:00Z`) },
    })
    ayesha = await signInStudent(world, 1)
    bilal = await signInStudent(world, 2)
    const room = await createRoomFor(world.admin, {
      name: "Hall A",
      type: "Physical",
      capacity: 30,
      location: "Main campus",
    })
    if (!room.ok) throw new Error(room.error)
    roomId = room.data.id
  })

  /** Sits, marks and sends a unit; publishes it unless told not to. */
  const runUnit = async (unit: string, start: string, publish = true) => {
    const exam = await saveExamFor(world.admin, {
      batchId: world.batchId,
      unit,
      type: "Written",
      date: campusToday(),
      start,
      end: start.replace(":00", ":30"),
      roomId,
      invigilatorIds: [world.admin.viewer!.membershipId],
      maxMarks: 50,
      weight: 40,
    })
    if (!exam.ok) throw new Error(exam.error)
    const cw = await sendMarksFor(world.admin, {
      batchId: world.batchId,
      unit,
      rows: [
        { studentId: ayesha.id, score: 80, feedback: "" },
        { studentId: bilal.id, score: 50, feedback: "" },
      ],
    })
    if (!cw.ok) throw new Error(cw.error)
    const sent = await sendResultsFor(world.admin, {
      examId: exam.data.id,
      rows: [
        { studentId: ayesha.id, marks: 45, absent: false },
        { studentId: bilal.id, marks: 20, absent: false },
      ],
    })
    if (!sent.ok) throw new Error(sent.error)
    if (publish) await publishResultsFor(world.admin, { sheetId: sent.data.id })
  }

  it("shows a student only their own published results", async () => {
    await runUnit(UNIT_1, "00:00")
    await runUnit(UNIT_2, "01:00", false)
    const desk = await studentResults(world.admin, ayesha.id)
    expect(desk).toHaveLength(2)
    const own = await studentResults(ayesha.ctx, ayesha.id)
    expect(own.map((r) => r.unit)).toEqual([UNIT_1])
    await expect(studentResults(ayesha.ctx, bilal.id)).rejects.toThrow()
  })

  it("gives the award only once every unit is passed", async () => {
    await runUnit(UNIT_1, "00:00")
    let t = (await transcript(world.admin, ayesha.id))!
    expect(t.award).toMatchObject({ complete: false, award: null })
    await runUnit(UNIT_2, "01:00")
    t = (await transcript(world.admin, ayesha.id))!
    expect(t.award.complete).toBe(true)
    expect(t.award.award).not.toBeNull()
    expect(t.award.average).toBe(averageScore(t.results))
  })

  it("shows a parent only children with portal access", async () => {
    await runUnit(UNIT_1, "00:00")
    const parent = await buildContext({
      authUserId: await makeMember("parent"),
    })
    const g = await prisma.guardian.create({
      data: {
        tenantId: world.admin.tenantId,
        name: "Imran Khan",
        phone: "+92 300 7654321",
        userId: parent.viewer!.membershipId,
      },
    })
    await prisma.studentGuardian.create({
      data: {
        tenantId: world.admin.tenantId,
        studentId: ayesha.id,
        guardianId: g.id,
        relation: "Father",
        portalAccess: true,
      },
    })
    const mine = await myResults(parent)
    expect(mine.map((m) => m.student.id)).toEqual([ayesha.id])
    expect(mine[0]!.results).toHaveLength(1)
    await expect(transcript(parent, bilal.id)).rejects.toThrow()
  })
})
