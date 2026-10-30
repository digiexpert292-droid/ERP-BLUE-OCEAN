// Row shapes shared by dashboard widgets; the figures come from `insights.ts`.

export type TodayClass = {
  id: string
  time: string
  batch: string
  topic: string
  trainer: string
  room: string
  status: "Scheduled" | "Live" | "Completed" | "Cancelled"
}

export type StudentRow = {
  id: string
  name: string
  programme: string
  batch: string
  intake: string
  attendance: number
  fees: "Paid" | "Partial" | "Overdue"
  status: "Active" | "Enrolled" | "On hold" | "Completed" | "Withdrawn"
}
