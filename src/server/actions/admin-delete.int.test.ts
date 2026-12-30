import { beforeEach, describe, expect, it } from "vitest"
import { defaultQuizOptions } from "@/lib/lms-rules"
import { addDays, campusToday } from "@/lib/time"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { prisma } from "@/server/db/prisma"
import {
  deleteTemplateFor,
  saveTemplateFor,
} from "@/server/modules/certificates/templates"
import {
  deleteEventFor,
  rsvpFor,
  saveEventFor,
} from "@/server/modules/comms/events"
import {
  deleteSurveyFor,
  sendSurveyFor,
} from "@/server/modules/engagement/surveys"
import {
  addApplicantFor,
  deleteJobFor,
  saveJobFor,
} from "@/server/modules/hr/recruitment"
import { addStaff, must } from "@/server/modules/hr/test-world"
import {
  deleteAssignmentFor,
  getAssignment,
  saveAssignmentFor,
} from "@/server/modules/lms/assignments"
import { saveQuestionFor } from "@/server/modules/lms/questions"
import {
  deleteQuizFor,
  getQuiz,
  saveQuizFor,
} from "@/server/modules/lms/quizzes"
import {
  lmsWorld,
  signInStudent,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"

const soon = addDays(campusToday(), 7)
const refused = (error: string) => ({
  ok: false,
  error: expect.stringContaining(error),
})

describe("admin deletes", () => {
  let world: LmsWorld

  beforeEach(async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
  })

  const event = async () =>
    must(
      await saveEventFor(world.admin, {
        title: "CV workshop",
        kind: "Workshop",
        date: soon,
        start: "10:00",
        end: "12:00",
        location: "Seminar Hall",
        audience: "Everyone",
        description: "",
        rsvp: true,
      }),
    ).id
  const job = async () =>
    must(
      await saveJobFor(world.admin, {
        id: "",
        title: "Visiting trainer",
        department: "Academics",
        type: "Visiting",
        closesOn: soon,
        open: true,
      }),
    ).id
  const assignment = async (status: "Draft" | "Published") =>
    must(
      await saveAssignmentFor(world.admin, {
        batchId: world.batchId,
        unit: UNIT_1,
        title: "Build a REST API",
        instructions: "Hand in one PDF.",
        due: "2090-10-15",
        maxMarks: 100,
        rubricId: null,
        allowLate: false,
        latePenaltyPercent: 0,
        status,
      }),
    ).id
  const template = async () =>
    must(
      await saveTemplateFor(world.admin, {
        name: "HNC completion",
        heading: "Certificate of Completion",
        body: "{{student_name}} completed {{course}}.",
        accent: "navy",
        signatories: [{ name: "Ali Raza", role: "Principal" }],
        showQr: true,
        needResults: true,
        needAttendance: true,
        needFees: true,
        active: true,
      }),
    ).id

  it("deletes an event until someone answers it", async () => {
    must(await deleteEventFor(world.admin, { id: await event() }))
    expect(await prisma.event.count()).toBe(0)
    expect(
      await prisma.auditLog.findFirstOrThrow({ where: { action: "delete" } }),
    ).toMatchObject({
      recordType: "event",
      summary: "Event deleted: CV workshop",
    })

    const id = await event()
    const { ctx } = await signInStudent(world, 1)
    must(await rsvpFor(ctx, { eventId: id, answer: "Going" }))
    expect(await deleteEventFor(world.admin, { id })).toEqual(
      refused("already answered"),
    )
    expect(await prisma.eventRsvp.count()).toBe(1)
  })

  it("deletes a job post until someone applies", async () => {
    must(await deleteJobFor(world.admin, { id: await job() }))
    const id = await job()
    must(
      await addApplicantFor(world.admin, {
        jobId: id,
        name: "Hina Aslam",
        email: "hina@example.com",
        phone: "03001234567",
      }),
    )
    expect(await deleteJobFor(world.admin, { id })).toEqual(
      refused("has applicants"),
    )
    expect(await prisma.applicant.count()).toBe(1)
  })

  it("deletes a survey until someone answers", async () => {
    const send = async () =>
      must(
        await sendSurveyFor(world.admin, {
          title: "Course feedback",
          audience: { kind: "all" },
          anonymous: true,
          closes: soon,
          questions: [{ kind: "rating", text: "How was it?" }],
        }),
      ).id
    must(await deleteSurveyFor(world.admin, { id: await send() }))
    expect(await prisma.surveyQuestion.count()).toBe(0)
    const id = await send()
    await prisma.surveyResponse.create({
      data: { tenantId: INSTITUTE_ID, surveyId: id },
    })
    expect(await deleteSurveyFor(world.admin, { id })).toEqual(
      refused("have answered"),
    )
  })

  it("deletes a draft assignment, not a published one", async () => {
    const draft = await assignment("Draft")
    expect(await getAssignment(world.admin, draft)).toMatchObject({
      canDelete: true,
    })
    must(await deleteAssignmentFor(world.admin, { id: draft }))
    const live = await assignment("Published")
    expect(await getAssignment(world.admin, live)).toMatchObject({
      canDelete: false,
    })
    expect(await deleteAssignmentFor(world.admin, { id: live })).toEqual(
      refused("Only a draft"),
    )
    expect(await prisma.assignment.count()).toBe(1)
  })

  it("deletes a draft quiz with its options, and keeps the bank", async () => {
    const question = must(
      await saveQuestionFor(world.admin, {
        courseId: world.computing,
        unit: UNIT_1,
        type: "Multiple choice",
        text: "Is TCP reliable?",
        options: ["Yes", "No"],
        answer: 0,
        marks: 2,
        difficulty: "Easy",
      }),
    ).id
    const { id: studentId } = await signInStudent(world, 1)
    const save = async (intent: "draft" | "submit") =>
      must(
        await saveQuizFor(world.admin, {
          batchId: world.batchId,
          title: "Networking basics",
          timeLimit: 15,
          maxAttempts: 1,
          opens: "2090-10-01",
          closes: "2090-10-04",
          shuffle: true,
          resultsImmediate: true,
          questionIds: [question],
          options: { ...defaultQuizOptions, draw: 1, sectionsByUnit: true },
          accommodations: [{ studentId, extraMinutes: 10 }],
          intent,
        }),
      ).id
    const draft = await save("draft")
    expect(await getQuiz(world.admin, draft)).toMatchObject({ canDelete: true })
    must(await deleteQuizFor(world.admin, { id: draft }))
    const where = { quizId: draft }
    expect(
      await Promise.all([
        prisma.quizQuestion.count({ where }),
        prisma.quizSettings.count({ where }),
        prisma.quizSection.count({ where }),
        prisma.questionPool.count({ where }),
        prisma.quizAccommodation.count({ where }),
      ]),
    ).toEqual([0, 0, 0, 0, 0])
    expect(await prisma.question.count()).toBe(1)

    const live = await save("submit")
    expect(await deleteQuizFor(world.admin, { id: live })).toEqual(
      refused("Only a draft"),
    )
  })

  it("deletes a certificate design until a certificate uses it", async () => {
    must(await deleteTemplateFor(world.admin, { id: await template() }))
    const id = await template()
    const { id: studentId } = await signInStudent(world, 1)
    await prisma.certificate.create({
      data: {
        tenantId: INSTITUTE_ID,
        number: "BO-CERT-90-0001",
        studentName: "Student 1",
        course: "HNC Computing",
        studentId,
        templateId: id,
        batchId: world.batchId,
        issuedById: world.admin.viewer!.membershipId,
        issuedOn: new Date("2090-01-01"),
      },
    })
    expect(await deleteTemplateFor(world.admin, { id })).toEqual(
      refused("Certificates were issued"),
    )
  })

  it("refuses roles that may edit these records but are not admins", async () => {
    const [coordinator, hr] = await Promise.all([
      addStaff(world.admin, "Coordinator One", { role: "coordinator" }),
      addStaff(world.admin, "Hina HR", { role: "hr" }),
    ])
    const forbidden = {
      ok: false,
      error: "You don't have permission to do this.",
    }
    const draft = await assignment("Draft")
    expect(await getAssignment(coordinator.ctx, draft)).toMatchObject({
      canEdit: true,
      canDelete: false,
    })
    expect(await deleteAssignmentFor(coordinator.ctx, { id: draft })).toEqual(
      forbidden,
    )
    expect(
      await deleteEventFor(coordinator.ctx, { id: await event() }),
    ).toEqual(forbidden)
    expect(await deleteJobFor(hr.ctx, { id: await job() })).toEqual(forbidden)
    expect(await prisma.auditLog.count({ where: { action: "delete" } })).toBe(0)
  })
})
