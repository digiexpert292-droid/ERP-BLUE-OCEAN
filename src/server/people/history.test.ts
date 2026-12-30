import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { HISTORY, NOT_HISTORY } from "./history"

// Keeps the history lists in step with the schema: a new table that mentions
// a person must be put in one of them, or a delete could take its rows along.

const PERSON =
  /^((student|trainer|teacher|classTeacher|staff|guardian|user|person|counsellor|manager|reviewer|approver|author|sender|cashier|respondent|assignee|coverUser)Id|\w+By(Id)?)$/

function columns() {
  const schema = readFileSync(
    path.resolve(process.cwd(), "prisma/schema.prisma"),
    "utf8",
  )
  const all: string[] = []
  let model = ""
  for (const line of schema.split(/\r?\n/)) {
    const start = /^model (\w+)/.exec(line)
    if (start) model = start[1]!
    else if (line.startsWith("}")) model = ""
    else if (model) {
      const column = /^\s+(\w+)\s+String\b/.exec(line)?.[1]
      if (column) all.push(`${model}.${column}`)
    }
  }
  return all
}

describe("history lists", () => {
  const all = columns()
  const listed = [...Object.keys(HISTORY), ...NOT_HISTORY]

  it("name only columns that exist, each once", () => {
    expect(listed.filter((c) => !all.includes(c))).toEqual([])
    expect(new Set(listed).size).toBe(listed.length)
  })

  it("cover every column that mentions a person", () => {
    const mentions = all.filter((c) => PERSON.test(c.split(".")[1]!))
    expect(mentions.length).toBeGreaterThan(100)
    expect(mentions.filter((c) => !listed.includes(c))).toEqual([])
  })
})
