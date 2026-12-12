import { beforeEach, describe, expect, it } from "vitest"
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
import { academicReport } from "./stats"

describe("academic report", () => {
  let world: LmsWorld
  beforeEach(async () => {
    world = await lmsWorld()
    await prisma.batch.updateMany({
      data: { startDate: new Date(`${addDays(campusToday(), -60)}T00:00:00Z`) },
    })
  })

  it("counts only published result sheets", async () => {
    const a = (await signInStudent(world, 1)).id
    const room = await createRoomFor(world.admin, {
      name: "Hall A",
      type: "Physical",
      capacity: 30,
      location: "Main campus",
    })
    if (!room.ok) throw new Error(room.error)
    for (const [unit, start, publish] of [
      [UNIT_1, "00:00", true],
      [UNIT_2, "01:00", false],
    ] as const) {
      const exam = await saveExamFor(world.admin, {
        batchId: world.batchId,
        unit,
        type: "Written",
        date: campusToday(),
        start,
        end: start.replace(":00", ":30"),
        roomId: room.data.id,
        invigilatorIds: [world.admin.viewer!.membershipId],
        maxMarks: 50,
        weight: 40,
      })
      if (!exam.ok) throw new Error(exam.error)
      await sendMarksFor(world.admin, {
        batchId: world.batchId,
        unit,
        rows: [{ studentId: a, score: 80, feedback: "" }],
      })
      const sent = await sendResultsFor(world.admin, {
        examId: exam.data.id,
        rows: [{ studentId: a, marks: 45, absent: false }],
      })
      if (!sent.ok) throw new Error(sent.error)
      if (publish)
        await publishResultsFor(world.admin, { sheetId: sent.data.id })
    }
    const report = await academicReport(world.admin)
    expect(report.sheets.map((s) => s.unit)).toEqual([UNIT_1])
    expect(report.sheets[0]!.rows).toHaveLength(1)
  })

  it("needs reports access", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("student"),
    })
    await expect(academicReport(trainer)).rejects.toThrow()
  })
})
