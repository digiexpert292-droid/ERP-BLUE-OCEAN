import { beforeEach, describe, expect, it } from "vitest"
import { buildContext } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { makeMember } from "@/test/factories"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  deleteAnnouncementFor,
  listAnnouncements,
  markAnnouncementReadFor,
  readReceipts,
  saveAnnouncementFor,
  sendDueAnnouncements,
} from "./announcements"

const post = (over: Record<string, unknown> = {}) => ({
  title: "Campus closed Friday",
  body: "The campus is closed this Friday for maintenance.",
  audience: { kind: "Everyone" },
  channels: ["Portal", "Email"],
  pinned: false,
  send: true,
  ...over,
})

describe("announcements", () => {
  let world: LmsWorld

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
  })

  /** A parent with portal access linked to a student. */
  async function parentOf(studentId: string) {
    const account = await makeMember("parent")
    const user = await prisma.user.findFirstOrThrow({
      where: { authUserId: account },
    })
    const guardian = await prisma.guardian.create({
      data: {
        tenantId: world.admin.tenantId,
        userId: user.id,
        name: "Parent",
        phone: "+92 300 0000000",
      },
    })
    await prisma.studentGuardian.create({
      data: {
        tenantId: world.admin.tenantId,
        studentId,
        guardianId: guardian.id,
        relation: "Father",
        portalAccess: true,
      },
    })
    return user.id
  }

  it("refuses a trainer posting to a batch they do not teach", async () => {
    const trainer = await signInTrainer(world)
    const r = await saveAnnouncementFor(
      trainer,
      post({ audience: { kind: "Batch", value: world.otherBatchId } }),
    )
    expect(r).toMatchObject({ ok: false })
    const ok = await saveAnnouncementFor(
      trainer,
      post({ audience: { kind: "Batch", value: world.batchId } }),
    )
    expect(ok.ok).toBe(true)
  })

  it("refuses a trainer whose switch is off", async () => {
    const trainer = await signInTrainer(world, { "announcements.post": false })
    const r = await saveAnnouncementFor(
      trainer,
      post({ audience: { kind: "Batch", value: world.batchId } }),
    )
    expect(r.ok).toBe(false)
  })

  it("reaches a batch's students and their parents, and no one else", async () => {
    const s1 = await signInStudent(world, 1)
    const s2 = await signInStudent(world, 2, world.otherBatchId)
    const parent = await parentOf(s1.id)
    const r = await saveAnnouncementFor(
      world.admin,
      post({ audience: { kind: "Batch", value: world.batchId } }),
    )
    if (!r.ok) throw new Error(r.error)
    const got = await prisma.notification.findMany({ select: { userId: true } })
    expect(got.map((n) => n.userId).sort()).toEqual(
      [s1.ctx.viewer!.membershipId, parent].sort(),
    )
    expect(await listAnnouncements(s2.ctx)).toHaveLength(0)
    const [seen] = await listAnnouncements(s1.ctx)
    expect(seen?.recipients).toBe(2)

    expect((await markAnnouncementReadFor(s1.ctx, { id: r.data.id })).ok).toBe(
      true,
    )
    expect((await markAnnouncementReadFor(s2.ctx, { id: r.data.id })).ok).toBe(
      false,
    )
    const receipts = await readReceipts(world.admin, r.data.id)
    expect(receipts.filter((x) => x.readAt)).toHaveLength(1)
    await expect(readReceipts(s1.ctx, r.data.id)).rejects.toThrow()
  })

  it("shows earlier announcements to a parent whose login came later", async () => {
    const s1 = await signInStudent(world, 1)
    const r = await saveAnnouncementFor(
      world.admin,
      post({ audience: { kind: "Batch", value: world.batchId } }),
    )
    if (!r.ok) throw new Error(r.error)
    const everyone = await saveAnnouncementFor(world.admin, post())
    if (!everyone.ok) throw new Error(everyone.error)
    const userId = await parentOf(s1.id)
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    const parent = await buildContext({ authUserId: user.authUserId! })
    const seen = await listAnnouncements(parent)
    expect(seen.map((a) => a.id).sort()).toEqual(
      [r.data.id, everyone.data.id].sort(),
    )
    expect((await markAnnouncementReadFor(parent, { id: r.data.id })).ok).toBe(
      true,
    )
    const s2 = await signInStudent(world, 2, world.otherBatchId)
    expect((await listAnnouncements(s2.ctx)).map((a) => a.id)).toEqual([
      everyone.data.id,
    ])
  })

  it("sends a scheduled announcement once even when the job runs twice", async () => {
    const s1 = await signInStudent(world, 1)
    const r = await saveAnnouncementFor(
      world.admin,
      post({ sendAt: "2090-01-01T09:00" }),
    )
    expect(r).toMatchObject({ ok: true, data: { status: "Scheduled" } })
    expect(await listAnnouncements(s1.ctx)).toHaveLength(0)
    const later = new Date("2091-01-01T00:00:00Z")
    expect(await sendDueAnnouncements(world.admin.tenantId, later)).toBe(1)
    expect(await sendDueAnnouncements(world.admin.tenantId, later)).toBe(0)
    expect(
      await prisma.notification.count({
        where: { userId: s1.ctx.viewer!.membershipId },
      }),
    ).toBe(1)
    expect(await listAnnouncements(s1.ctx)).toHaveLength(1)
  })

  it("never shows a student a draft", async () => {
    const s1 = await signInStudent(world, 1)
    const r = await saveAnnouncementFor(world.admin, post({ send: false }))
    expect(r).toMatchObject({ ok: true, data: { status: "Draft" } })
    expect(await listAnnouncements(s1.ctx)).toHaveLength(0)
    expect(await listAnnouncements(world.admin)).toHaveLength(1)
  })

  it("deletes a draft, and a sent one from everyone's portal", async () => {
    const s1 = await signInStudent(world, 1)
    const draft = await saveAnnouncementFor(world.admin, post({ send: false }))
    if (!draft.ok) throw new Error(draft.error)
    expect(
      await deleteAnnouncementFor(world.admin, { id: draft.data.id }),
    ).toMatchObject({ ok: true })
    const sent = await saveAnnouncementFor(world.admin, post())
    if (!sent.ok) throw new Error(sent.error)
    expect(
      await deleteAnnouncementFor(world.admin, { id: sent.data.id }),
    ).toMatchObject({ ok: true })
    expect(await listAnnouncements(world.admin)).toHaveLength(0)
    expect(await listAnnouncements(s1.ctx)).toHaveLength(0)
    expect(
      await prisma.notification.count({ where: { type: "Announcement" } }),
    ).toBe(0)
  })

  it("changes only the words and the pin of a sent announcement", async () => {
    const s1 = await signInStudent(world, 1)
    const r = await saveAnnouncementFor(world.admin, post({ pinned: true }))
    if (!r.ok) throw new Error(r.error)
    const edit = await saveAnnouncementFor(
      world.admin,
      post({
        id: r.data.id,
        title: "Changed",
        audience: { kind: "Role", value: "Trainers" },
        send: false,
      }),
    )
    expect(edit).toMatchObject({ ok: true, data: { status: "Sent" } })
    expect(await listAnnouncements(s1.ctx)).toMatchObject([
      { title: "Changed", pinned: false, audienceName: "Everyone" },
    ])
    // The notice in the portal has the new words, and there is still one.
    expect(
      await prisma.notification.findMany({
        where: { userId: s1.ctx.viewer!.membershipId },
        select: { title: true },
      }),
    ).toEqual([{ title: "Changed" }])
  })

  it("reaches a batch's trainer but not a student who finished", async () => {
    const trainer = await signInTrainer(world)
    const s1 = await signInStudent(world, 1)
    const s2 = await signInStudent(world, 2)
    await prisma.enrolment.updateMany({
      where: { studentId: s2.id },
      data: { status: "COMPLETED" },
    })
    for (const audience of [
      { kind: "Batch", value: world.batchId },
      { kind: "Course", value: world.computing },
    ])
      expect(
        (await saveAnnouncementFor(world.admin, post({ audience }))).ok,
      ).toBe(true)
    expect(await listAnnouncements(trainer)).toHaveLength(2)
    expect(await listAnnouncements(s1.ctx)).toHaveLength(2)
    expect(await listAnnouncements(s2.ctx)).toHaveLength(0)
  })

  it("lets a student only read", async () => {
    const s1 = await signInStudent(world, 1)
    const r = await saveAnnouncementFor(s1.ctx, post())
    expect(r.ok).toBe(false)
  })
})
