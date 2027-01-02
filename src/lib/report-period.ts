import { addDays } from "@/lib/time"

// What a report is narrowed to, read from its address. Data-free.

export type ReportFilter = {
  batchId?: string
  /** First and last day, both included ("YYYY-MM-DD"). */
  from?: string
  to?: string
}

type Params = Record<string, string | string[] | undefined>

const day = (v: Params[string]) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v))
    ? v
    : undefined

/** Reads the filter; anything that is not a date or an id is ignored. */
export function reportFilter(params: Params): ReportFilter {
  const batch = params.batch
  const from = day(params.from)
  const to = day(params.to)
  return {
    ...(typeof batch === "string" && batch ? { batchId: batch } : {}),
    // Dates the wrong way round are swapped.
    ...(from && to && from > to
      ? { from: to, to: from }
      : { ...(from ? { from } : {}), ...(to ? { to } : {}) }),
  }
}

/** The day after the last one, for "before" comparisons. */
export const dayAfter = (date: string) => addDays(date, 1)
