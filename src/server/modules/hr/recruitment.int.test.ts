import { beforeEach, describe, expect, it } from "vitest"
import { addDays, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import {
  addApplicantFor,
  moveApplicantFor,
  recruitment,
  saveJobFor,
} from "./recruitment"
import { hrWorld } from "./test-world"

const job = {
  id: "",
  title: "Visiting trainer – Computing",
  department: "Academics",
  type: "Visiting",
  closesOn: addDays(campusToday(), 14),
  open: true,
}
const applicant = {
  name: "Hina Aslam",
  email: "Hina@example.com",
  phone: "03001234567",
}

describe("recruitment", () => {
  let admin: Context

  beforeEach(async () => {
    admin = await hrWorld()
  })

  async function addJob() {
    const r = await saveJobFor(admin, job)
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  it("adds a job post and an applicant, refusing the same email twice", async () => {
    const jobId = await addJob()
    expect((await addApplicantFor(admin, { ...applicant, jobId })).ok).toBe(
      true,
    )
    const twice = await addApplicantFor(admin, {
      ...applicant,
      email: "hina@EXAMPLE.com",
      jobId,
    })
    expect(twice.ok).toBe(false)

    const view = await recruitment(admin)
    expect(view.jobs).toEqual([
      expect.objectContaining({ status: "Open", applicants: 1, hired: 0 }),
    ])
    expect(view.applicants).toEqual([
      expect.objectContaining({
        name: "Hina Aslam",
        email: "hina@example.com",
        stage: "Applied",
      }),
    ])
  })

  it("moves one stage at a time to Hired, keeping notes", async () => {
    const jobId = await addJob()
    const a = await addApplicantFor(admin, { ...applicant, jobId })
    if (!a.ok) throw new Error(a.error)
    const move = (stage: string, note = "", score = 0) =>
      moveApplicantFor(admin, { id: a.data.id, stage, note, score })

    expect((await move("Interview")).ok).toBe(false)
    for (const stage of ["Shortlisted", "Interview"])
      expect((await move(stage)).ok).toBe(true)
    expect((await move("Offer", "Strong in databases", 4)).ok).toBe(true)
    expect((await move("Hired")).ok).toBe(true)
    expect((await move("Rejected")).ok).toBe(false)

    const view = await recruitment(admin)
    expect(view.jobs[0]).toMatchObject({ hired: 1 })
    expect(view.applicants[0]).toMatchObject({
      stage: "Hired",
      notes: [
        expect.objectContaining({ note: "Strong in databases", score: 4 }),
      ],
    })
  })

  it("takes no applicants on a closed post", async () => {
    const jobId = await addJob()
    expect(
      (await saveJobFor(admin, { ...job, id: jobId, open: false })).ok,
    ).toBe(true)
    const r = await addApplicantFor(admin, { ...applicant, jobId })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toMatch(/closed/)
  })
})
