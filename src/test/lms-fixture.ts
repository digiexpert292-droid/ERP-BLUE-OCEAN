import { SEED_ACCOUNTS, seed } from "../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { createStudentFor } from "@/server/modules/students/students"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "./db-reset"
import { makeAccount } from "./factories"

// A small institute for LMS database tests: two courses with two units each,
// one batch on each, and helpers to sign in a trainer or a student.

export const UNIT_1 = "Unit 1 Programming"
export const UNIT_2 = "Unit 2 Networking"

export type LmsWorld = {
  admin: Context
  /** HNC Computing and its batch C1. */
  computing: string
  batchId: string
  /** HNC Business and its batch B1. */
  business: string
  otherBatchId: string
}

function must<T>(r: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

export async function lmsWorld(): Promise<LmsWorld> {
  await resetDb()
  await seed(prisma, "Seed@12345")
  const admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  const programme = must(
    await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      durationMonths: 12,
      progression: "",
    }),
  )
  const intake = must(
    await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    }),
  )
  const course = async (code: string, name: string) =>
    must(
      await createCourseFor(admin, {
        code,
        name,
        programmeId: programme.id,
        pathway: name,
        credits: 120,
        units: `${UNIT_1}\n${UNIT_2}`,
        status: "Active",
      }),
    ).id
  const batch = async (code: string, courseId: string) =>
    must(
      await createBatchFor(admin, {
        code,
        courseId,
        intakeId: intake.id,
        roomId: "",
        mode: "Full-time",
        capacity: 25,
        start: "2090-09-21",
        end: "2091-09-20",
      }),
    ).id

  const computing = await course("HNC-COM", "HNC Computing")
  const business = await course("HNC-BUS", "HNC Business")
  return {
    admin,
    computing,
    business,
    batchId: await batch("C1", computing),
    otherBatchId: await batch("B1", business),
  }
}

/** A trainer teaching batch C1, signed in. */
export async function signInTrainer(
  world: LmsWorld,
  switches: Record<string, boolean> = {},
): Promise<Context> {
  const email = "usman@example.com"
  must(
    await createTrainerFor(world.admin, {
      name: "Usman Tariq",
      email,
      phone: "+92 301 1111111",
      type: "Visiting",
      qualification: "MS CS",
      subjects: "Programming",
      ratePerHour: "2500",
      monthlySalary: "",
      city: "Lahore",
      switches,
      batchIds: [world.batchId],
    }),
  )
  const account = await makeAccount(email)
  await prisma.user.updateMany({
    where: { email },
    data: { authUserId: account.id, status: "ACTIVE" },
  })
  return buildContext({ authUserId: account.id })
}

/** Student `n` enrolled on a batch, with a portal login, signed in. */
export async function signInStudent(
  world: LmsWorld,
  n: number,
  batchId = world.batchId,
): Promise<{ id: string; ctx: Context }> {
  const email = `s${n}@example.com`
  const { id } = must(
    await createStudentFor(world.admin, {
      name: `Student ${n}`,
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: `34101-123456${n}-2`,
      phone: "+92 300 1234567",
      email,
      address: "House 12",
      city: "Gujranwala",
      country: "Pakistan",
      guardianName: "",
      guardianRelation: "",
      guardianPhone: "",
      guardianEmail: "",
      parentPortal: false,
      courseId: batchId === world.batchId ? world.computing : world.business,
      batchId,
      notes: "",
    }),
  )
  const account = await makeAccount(email)
  const role = await prisma.role.findFirstOrThrow({ where: { key: "student" } })
  const user = await prisma.user.create({
    data: {
      tenantId: world.admin.tenantId,
      authUserId: account.id,
      name: `Student ${n}`,
      email,
      status: "ACTIVE",
      roleId: role.id,
    },
  })
  await prisma.student.update({ where: { id }, data: { userId: user.id } })
  return { id, ctx: await buildContext({ authUserId: account.id }) }
}
