import type { InstituteType } from "@/lib/tenancy"

// Words that change with the kind of institute (Trainer vs Teacher, Batch vs
// Section). Data-free. Screens switch to these in the school-mode phase.

export const termKeys = [
  "trainer",
  "trainers",
  "batch",
  "batches",
  "course",
  "courses",
  "programme",
  "intake",
  "unit",
  "enrolment",
  "student",
  "students",
] as const
export type TermKey = (typeof termKeys)[number]
export type Terms = Record<TermKey, string>

type Base = {
  trainer: [string, string]
  batch: [string, string]
  course: [string, string]
  programme: string
  intake: string
  unit: string
  enrolment: string
  student?: [string, string]
}

const words: Record<InstituteType, Base> = {
  academy: {
    trainer: ["Trainer", "Trainers"],
    batch: ["Batch", "Batches"],
    course: ["Course", "Courses"],
    programme: "Programme",
    intake: "Intake",
    unit: "Unit",
    enrolment: "Enrolment",
  },
  school: {
    trainer: ["Teacher", "Teachers"],
    batch: ["Section", "Sections"],
    course: ["Subject", "Subjects"],
    programme: "Class",
    intake: "Session",
    unit: "Chapter",
    enrolment: "Admission",
  },
  college: {
    trainer: ["Lecturer", "Lecturers"],
    batch: ["Section", "Sections"],
    course: ["Course", "Courses"],
    programme: "Programme",
    intake: "Semester",
    unit: "Unit",
    enrolment: "Registration",
  },
  coaching: {
    trainer: ["Tutor", "Tutors"],
    batch: ["Batch", "Batches"],
    course: ["Course", "Courses"],
    programme: "Programme",
    intake: "Intake",
    unit: "Topic",
    enrolment: "Enrolment",
  },
  corporate: {
    trainer: ["Facilitator", "Facilitators"],
    batch: ["Cohort", "Cohorts"],
    course: ["Course", "Courses"],
    programme: "Programme",
    intake: "Cycle",
    unit: "Module",
    enrolment: "Enrolment",
    student: ["Learner", "Learners"],
  },
}

export function termsFor(type: InstituteType): Terms {
  const w = words[type]
  const [student, students] = w.student ?? ["Student", "Students"]
  return {
    trainer: w.trainer[0],
    trainers: w.trainer[1],
    batch: w.batch[0],
    batches: w.batch[1],
    course: w.course[0],
    courses: w.course[1],
    programme: w.programme,
    intake: w.intake,
    unit: w.unit,
    enrolment: w.enrolment,
    student,
    students,
  }
}
