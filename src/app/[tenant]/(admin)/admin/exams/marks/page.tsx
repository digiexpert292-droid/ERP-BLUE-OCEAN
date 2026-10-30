import type { Metadata } from "next"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ExamMarksEntry } from "@/components/exams/exam-marks-entry"
import {
  examById,
  examLabel,
  marksFor,
  resultSheets,
  sheetRows,
} from "@/lib/mock/exams"
import { studentById } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Exam marks entry" }

export default function ExamMarksPage() {
  const sheets = [...resultSheets].reverse().map((sheet) => {
    const exam = examById(sheet.examId)!
    const coursework = sheetRows(sheet)
    return {
      examId: exam.id,
      label: examLabel(exam),
      date: exam.date,
      maxMarks: exam.maxMarks,
      weight: exam.weight,
      sheetStatus: sheet.status,
      returnNote: sheet.returnNote,
      rows: marksFor(exam).map((m) => ({
        studentId: m.studentId,
        name: studentById(m.studentId)!.name,
        coursework: coursework.find((r) => r.studentId === m.studentId)!
          .coursework,
        marks: m.marks,
        absent: m.absent,
      })),
    }
  })
  return (
    <>
      <PageHeader
        title="Exam marks entry"
        description="Enter exam marks, mark absentees, and send the unit result sheet for coordinator approval."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ExamMarksEntry sheets={sheets} />
      </Suspense>
    </>
  )
}
