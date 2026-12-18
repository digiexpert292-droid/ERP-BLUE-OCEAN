import { describe, expect, it } from "vitest"
import { addDays, campusToday } from "@/lib/time"
import {
  ageOn,
  phone,
  staffSchema,
  studentUpdateSchema,
  trainerSchema,
} from "./people"

const staff = {
  name: "Sara Malik",
  designation: "Accountant",
  department: "Accounts",
  email: "sara@example.com",
  phone: "+92 300 1234567",
  joined: "2026-01-01",
  contractEnd: "",
  salary: "85000",
  loginRole: "",
}

const trainer = {
  name: "Ali Raza",
  email: "ali@example.com",
  phone: "03001234567",
  type: "Visiting",
  qualification: "MSc",
  subjects: "Computing",
  ratePerHour: "2500",
  monthlySalary: "",
  city: "Lahore",
}

const student = {
  id: "s1",
  name: "Hamza Ali",
  fatherName: "Ali Khan",
  gender: "Male",
  dob: "2005-04-12",
  cnic: "34101-1234567-1",
  phone: "+92 300 1234567",
  email: "hamza@example.com",
  address: "G.T. Road",
  city: "Gujranwala",
  country: "Pakistan",
  status: "Active",
}

describe("phone numbers", () => {
  it("accepts the usual ways a Pakistani number is typed, stored one way", () => {
    for (const typed of [
      "+92 300 1234567",
      "+923001234567",
      "0300-1234567",
      "03001234567",
      "923001234567",
      "3001234567",
    ])
      expect(phone.parse(typed)).toBe("+92 300 1234567")
  })

  it("refuses numbers that are not +92 and 10 digits", () => {
    for (const typed of [
      "0300",
      "+92 300 12345",
      "+92 300 123456789",
      "+44 7911 123456",
      "----------",
      "0300 123456a",
    ])
      expect(phone.safeParse(typed).success).toBe(false)
  })
})

describe("pay", () => {
  it("refuses a salary of 0 or less", () => {
    expect(staffSchema.safeParse({ ...staff, salary: "0" }).success).toBe(false)
    expect(staffSchema.safeParse({ ...staff, salary: "-5" }).success).toBe(
      false,
    )
    expect(staffSchema.safeParse(staff).success).toBe(true)
  })

  it("refuses an hourly rate of 0", () => {
    expect(
      trainerSchema.safeParse({ ...trainer, ratePerHour: "0" }).success,
    ).toBe(false)
    expect(trainerSchema.parse(trainer).phone).toBe("+92 300 1234567")
  })

  it("needs a monthly salary for a full-time trainer only", () => {
    const fullTime = { ...trainer, type: "Full-time" }
    expect(trainerSchema.safeParse(fullTime).success).toBe(false)
    expect(
      trainerSchema.safeParse({ ...fullTime, monthlySalary: "90000" }).success,
    ).toBe(true)
    expect(trainerSchema.safeParse(trainer).success).toBe(true)
  })
})

describe("date of birth", () => {
  it("refuses today, the future and impossible years", () => {
    const today = campusToday()
    for (const dob of [today, addDays(today, 1), "1850-01-01"])
      expect(studentUpdateSchema.safeParse({ ...student, dob }).success).toBe(
        false,
      )
    expect(studentUpdateSchema.safeParse(student).success).toBe(true)
  })
})

describe("ageOn", () => {
  it("counts whole years, before and after the birthday", () => {
    expect(ageOn("2005-04-12", "2026-04-11")).toBe(20)
    expect(ageOn("2005-04-12", "2026-04-12")).toBe(21)
  })
})
