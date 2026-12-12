import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { forTenant } from "@/server/db/tenant-scope"
import { enqueue } from "@/server/jobs/client"
import { resetDb } from "@/test/db-reset"
import { makeTenant } from "@/test/factories"
import { deliverAfterCommit, notifyUsers, queueMessages } from "./deliver"

describe("delivery", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
  })

  it("logs a queued email when no key is set, and records SMS as not sent", async () => {
    const ids = await admin.db.$transaction((tx) =>
      queueMessages(tx, [
        {
          channel: "EMAIL",
          to: "a@test.local",
          subject: "Hi",
          body: "x",
          source: "test",
        },
        { channel: "SMS", to: "0300", body: "x", source: "test" },
      ]),
    )
    expect(ids).toHaveLength(1)
    await deliverAfterCommit(admin.tenantId, ids)
    const rows = await admin.db.outboxMessage.findMany({
      orderBy: { channel: "asc" },
    })
    expect(rows.map((r) => [r.channel, r.status])).toEqual([
      ["EMAIL", "LOGGED"],
      ["SMS", "NOT_SENT"],
    ])
  })

  it("leaves no notification or outbox row when the save rolls back", async () => {
    const userId = admin.viewer!.membershipId
    await expect(
      admin.db.$transaction(async (tx) => {
        await notifyUsers(tx, {
          userIds: [userId],
          type: "Leave",
          title: "Leave approved",
          channels: ["Portal", "Email"],
        })
        throw new Error("rollback")
      }),
    ).rejects.toThrow("rollback")
    expect(await admin.db.outboxMessage.count()).toBe(0)
    expect(await admin.db.notification.count()).toBe(0)
  })

  it("notifies portal and email, and enqueue runs inline without a key", async () => {
    const userId = admin.viewer!.membershipId
    const ids = await admin.db.$transaction((tx) =>
      notifyUsers(tx, {
        userIds: [userId, userId],
        type: "Leave",
        title: "Leave approved",
        channels: ["Portal", "Email"],
      }),
    )
    expect(ids).toHaveLength(1)
    await enqueue("outbox/send", { tenantId: admin.tenantId, ids })
    const row = await admin.db.outboxMessage.findFirstOrThrow()
    expect(row.status).toBe("LOGGED")
    expect(await admin.db.notification.count()).toBe(1)
  })

  it("never reads another institute's outbox", async () => {
    await makeTenant("other-inst")
    await forTenant("other-inst").outboxMessage.create({
      data: { channel: "EMAIL", to: "x@y.z", body: "b", source: "t" } as never,
    })
    expect(await admin.db.outboxMessage.count()).toBe(0)
  })
})
