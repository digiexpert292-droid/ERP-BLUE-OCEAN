import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createStaffFor } from "@/server/modules/staff/staff"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"

// Database-test helpers for HR: an institute with the seed's roles and
// people added through the real actions. Imported by *.int.test.ts only.

export function must<T>(
  r: { ok: true; data: T } | { ok: false; error: string },
): T {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

export async function hrWorld(): Promise<Context> {
  await resetDb()
  await seed(prisma, "Seed@12345")
  return buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
}

let phone = 1000000

/** Activates an invited login and signs it in. */
async function signIn(email: string): Promise<Context> {
  const account = await makeAccount(email)
  await prisma.user.updateMany({
    where: { email },
    data: { authUserId: account.id, status: "ACTIVE" },
  })
  return buildContext({ authUserId: account.id })
}

export type Person = { userId: string; recordId: string; ctx: Context }

/** A staff member with a login of the given role, signed in. */
export async function addStaff(
  admin: Context,
  name: string,
  opts: {
    role?: "admin" | "coordinator" | "accounts" | "front_desk" | "hr"
    salary?: number
    joined?: string
  } = {},
): Promise<Person> {
  const email = `${name.toLowerCase().replace(/\W+/g, ".")}@example.com`
  const { id } = must(
    await createStaffFor(admin, {
      name,
      designation: "Officer",
      department: "Accounts",
      email,
      phone: `+92 300 ${++phone}`,
      joined: opts.joined ?? "2026-01-05",
      contractEnd: "",
      salary: String(opts.salary ?? 90000),
      loginRole: opts.role ?? "front_desk",
    }),
  )
  const ctx = await signIn(email)
  return { userId: ctx.viewer!.membershipId, recordId: id, ctx }
}

/** A staff member with no login (a record-only membership, e.g. a guard). */
export async function addStaffWithoutLogin(admin: Context, name: string) {
  return must(
    await createStaffFor(admin, {
      name,
      designation: "Guard",
      department: "Support",
      email: `${name.toLowerCase().replace(/\W+/g, ".")}@example.com`,
      phone: `+92 300 ${++phone}`,
      joined: "2026-01-05",
      contractEnd: "",
      salary: "40000",
      loginRole: "",
    }),
  )
}

/** A trainer with a login, signed in; joined on `joined`. */
export async function addTrainer(
  admin: Context,
  name: string,
  opts: {
    type?: "Full-time" | "Visiting"
    rate?: number
    /** Monthly salary of a full-time trainer. */
    salary?: number
    joined?: string
  } = {},
): Promise<Person> {
  const email = `${name.toLowerCase().replace(/\W+/g, ".")}@example.com`
  const { id } = must(
    await createTrainerFor(admin, {
      name,
      email,
      phone: `+92 301 ${++phone}`,
      type: opts.type ?? "Visiting",
      qualification: "MS CS",
      subjects: "Programming",
      ratePerHour: String(opts.rate ?? 2500),
      monthlySalary:
        opts.type === "Full-time" ? String(opts.salary ?? 100000) : "",
      city: "Lahore",
      switches: {},
      batchIds: [],
    }),
  )
  await prisma.trainer.update({
    where: { id },
    data: { joinedOn: new Date(opts.joined ?? "2026-01-05") },
  })
  const ctx = await signIn(email)
  return { userId: ctx.viewer!.membershipId, recordId: id, ctx }
}
