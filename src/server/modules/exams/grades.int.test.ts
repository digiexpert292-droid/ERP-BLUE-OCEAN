import { beforeEach, describe, expect, it } from "vitest"
import { gradeRules } from "@/lib/exam-rules"
import { lmsWorld, signInTrainer, type LmsWorld } from "@/test/lms-fixture"
import { gradeRulesFor, saveGradeRulesFor } from "./grades"

describe("grade rules", () => {
  let world: LmsWorld

  beforeEach(async () => {
    world = await lmsWorld()
  })

  const save = (rules: { grade: string; min: number; passing: boolean }[]) =>
    saveGradeRulesFor(world.admin, { rules })

  it("uses the Pearson defaults until a set is saved", async () => {
    expect(await gradeRulesFor(world.admin.db)).toEqual(gradeRules)
  })

  it("saves a set and reads it back highest first", async () => {
    expect(
      await save([
        { grade: "Fail", min: 0, passing: false },
        { grade: "Pass", min: 40, passing: true },
        { grade: "Distinction", min: 75, passing: true },
      ]),
    ).toMatchObject({ ok: true })
    expect(await gradeRulesFor(world.admin.db)).toEqual([
      { grade: "Distinction", min: 75, passing: true },
      { grade: "Pass", min: 40, passing: true },
      { grade: "Fail", min: 0, passing: false },
    ])
  })

  it.each([
    [
      "Two bands have the same minimum.",
      [
        { grade: "A", min: 50, passing: true },
        { grade: "B", min: 50, passing: true },
        { grade: "C", min: 0, passing: false },
      ],
    ],
    [
      "One band must start at 0.",
      [
        { grade: "A", min: 50, passing: true },
        { grade: "B", min: 10, passing: false },
      ],
    ],
    [
      "At least one band must be a pass.",
      [
        { grade: "A", min: 50, passing: false },
        { grade: "B", min: 0, passing: false },
      ],
    ],
  ])("refuses a bad set: %s", async (error, rules) => {
    expect(await save(rules)).toEqual({ ok: false, error })
  })

  it("refuses a minimum above 100 and an empty name", async () => {
    expect(
      await save([
        { grade: "A", min: 101, passing: true },
        { grade: "B", min: 0, passing: false },
      ]),
    ).toMatchObject({ ok: false })
    expect(
      await save([
        { grade: " ", min: 50, passing: true },
        { grade: "B", min: 0, passing: false },
      ]),
    ).toMatchObject({ ok: false })
  })

  it("keeps trainers out", async () => {
    const trainer = await signInTrainer(world)
    expect(
      await saveGradeRulesFor(trainer, {
        rules: [
          { grade: "A", min: 50, passing: true },
          { grade: "B", min: 0, passing: false },
        ],
      }),
    ).toMatchObject({ ok: false })
  })
})
