import { describe, expect, it } from "vitest"
import {
  bmiBand,
  healthAlert,
  vaccinationStatus,
  visitNeedsParentAlert,
  visitError,
  type MedicalProfile,
} from "@/lib/health-rules"

const profile = (patch: Partial<MedicalProfile> = {}): MedicalProfile => ({
  studentId: "S1",
  allergies: [],
  conditions: [],
  medicines: [],
  emergency: [],
  ...patch,
})

describe("healthAlert", () => {
  it("shows nothing for a missing or empty profile", () => {
    expect(healthAlert(undefined)).toBeNull()
    expect(healthAlert(profile({ bloodGroup: "B+" }))).toBeNull()
  })
  it("ignores conditions that are not serious", () => {
    expect(
      healthAlert(
        profile({ conditions: [{ name: "Short sight", serious: false }] }),
      ),
    ).toBeNull()
  })
  it("names allergies and serious conditions", () => {
    expect(healthAlert(profile({ allergies: ["Peanuts"] }))).toBe(
      "Allergy: Peanuts",
    )
    expect(
      healthAlert(profile({ conditions: [{ name: "Asthma", serious: true }] })),
    ).toBe("Asthma")
    expect(
      healthAlert(
        profile({
          allergies: ["Peanuts", "Penicillin"],
          conditions: [
            { name: "Asthma", serious: true },
            { name: "Short sight", serious: false },
          ],
        }),
      ),
    ).toBe("Allergy: Peanuts, Penicillin · Asthma")
  })
})

describe("visitNeedsParentAlert", () => {
  it("alerts parents when the student leaves school", () => {
    expect(visitNeedsParentAlert("Sent home")).toBe(true)
    expect(visitNeedsParentAlert("Referred to hospital")).toBe(true)
    expect(visitNeedsParentAlert("Back to class")).toBe(false)
    expect(visitNeedsParentAlert("Rested")).toBe(false)
  })
})

describe("vaccinationStatus", () => {
  const v = (dueOn: string, givenOn?: string) => ({
    studentId: "S1",
    vaccine: "Typhoid",
    dose: 1,
    dueOn,
    givenOn,
  })
  it("reads given, overdue, due within 30 days, or upcoming", () => {
    expect(vaccinationStatus(v("2026-09-01", "2026-09-02"), "2026-10-28")).toBe(
      "Given",
    )
    expect(vaccinationStatus(v("2026-10-27"), "2026-10-28")).toBe("Overdue")
    expect(vaccinationStatus(v("2026-10-28"), "2026-10-28")).toBe("Due")
    expect(vaccinationStatus(v("2026-11-27"), "2026-10-28")).toBe("Due")
    expect(vaccinationStatus(v("2026-11-28"), "2026-10-28")).toBe("Upcoming")
  })
})

describe("bmiBand", () => {
  it("rounds to one decimal and bands the result", () => {
    expect(bmiBand(170, 65)).toEqual({ bmi: 22.5, band: "Healthy" })
    expect(bmiBand(170, 50)).toEqual({ bmi: 17.3, band: "Under" })
    expect(bmiBand(170, 75)).toEqual({ bmi: 26, band: "Over" })
    expect(bmiBand(160, 80)).toEqual({ bmi: 31.3, band: "Obese" })
  })
})

describe("visitError", () => {
  const ok = { studentId: "S1", complaint: "Headache", treatment: "Rest" }
  it("needs a student, a complaint and the treatment given", () => {
    expect(visitError(ok)).toBeNull()
    expect(visitError({ ...ok, studentId: "" })).toMatch(/student/i)
    expect(visitError({ ...ok, complaint: " " })).toMatch(/complaint/i)
    expect(visitError({ ...ok, treatment: "" })).toMatch(/treatment/i)
  })
})
