import { describe, expect, it } from "vitest"
import { parseCsv } from "@/lib/csv"
import {
  STUDENT_IMPORT_HEADERS,
  STUDENT_IMPORT_TEMPLATE,
  checkImportRow,
} from "./student-import"

const row = {
  name: "Ahmed Raza",
  father_name: "Muhammad Raza",
  gender: "Male",
  date_of_birth: "2006-03-14",
  cnic: "34101-1234567-1",
  phone: "+92 300 1112223",
  email: "ahmed@example.com",
  address: "House 4 Satellite Town",
  city: "Gujranwala",
  country: "",
  batch_code: "",
}

describe("checkImportRow", () => {
  it("accepts a good row and fills the country", () => {
    expect(checkImportRow(row)).toMatchObject({
      ok: true,
      student: { name: "Ahmed Raza", country: "Pakistan", batchId: "" },
    })
  })

  it("lists every problem in a bad row once", () => {
    const result = checkImportRow({
      ...row,
      cnic: "3410112345671",
      phone: "0300",
      gender: "M",
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "Use 12345-1234567-1 (CNIC/B-Form) or a passport number",
        "Enter a Pakistani number: +92 and 10 digits, e.g. +92 300 1234567",
        "Select gender",
      ]),
    )
  })

  it("has a template whose rows pass", () => {
    const [header, ...body] = parseCsv(STUDENT_IMPORT_TEMPLATE)
    expect(header).toEqual([...STUDENT_IMPORT_HEADERS])
    for (const cells of body) {
      const values = Object.fromEntries(
        header!.map((h, i) => [h, cells[i] ?? ""]),
      )
      expect(checkImportRow(values).ok).toBe(true)
    }
  })
})
