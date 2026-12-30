import "server-only"
import type { TenantTx } from "@/server/db/tenant-scope"

// What counts as a person's history. Someone with any of it is never deleted:
// it would take their records along, or leave records pointing at nobody.
// A test compares these lists with the schema, so a new table that mentions a
// person has to be put in one of them.

/** "Model.column" → what the refusal calls it. */
export const HISTORY: Record<string, string> = {
  // Money first: it is the reason people recognise.
  "Invoice.studentId": "invoices",
  "Challan.studentId": "fee challans",
  "Fine.studentId": "fines",
  "Scholarship.studentId": "a scholarship",
  "StudentBalance.studentId": "a fee balance",
  "Payslip.userId": "payslips",
  "Contract.userId": "a contract",
  // Study
  "Enrolment.studentId": "an enrolment",
  "Attendance.studentId": "attendance",
  "DailyAttendance.studentId": "attendance",
  "JoinLog.studentId": "online class attendance",
  "Submission.studentId": "assignment work",
  "HomeworkSubmission.studentId": "homework",
  "QuizAttempt.studentId": "quiz attempts",
  "QuizAccommodation.studentId": "extra quiz time",
  "UnitMark.studentId": "marks",
  "ExamMark.studentId": "exam marks",
  "TermMark.studentId": "marks",
  "GradeEntry.studentId": "grades",
  "Result.studentId": "results",
  "ReportCard.studentId": "report cards",
  "ExternalExam.studentId": "external exams",
  "Certificate.studentId": "certificates",
  "StudentSection.studentId": "a class section",
  "Promotion.studentId": "a promotion",
  "PathEnrolment.studentId": "a learning path",
  "LessonProgress.studentId": "lesson progress",
  "LessonView.studentId": "lesson views",
  "LearnerNote.studentId": "lesson notes",
  "LessonQuestion.studentId": "lesson questions",
  "PointEvent.studentId": "points",
  "BadgeAward.studentId": "badges",
  // Care and campus
  "StudentNote.studentId": "staff notes",
  "Document.studentId": "documents",
  "BehaviourEntry.studentId": "behaviour entries",
  "CounsellingSession.studentId": "counselling sessions",
  "MedicalProfile.studentId": "a medical profile",
  "InfirmaryVisit.studentId": "infirmary visits",
  "Vaccination.studentId": "vaccinations",
  "HealthCheckup.studentId": "health check-ups",
  "GatePass.studentId": "gate passes",
  "HouseMember.studentId": "a house",
  "ParentLeaveRequest.studentId": "leave requests",
  "LibraryMember.personId": "a library card",
  // Parents
  "StudentGuardian.guardianId": "linked students",
  "ParentLeaveRequest.guardianId": "leave requests",
  "CircularAck.guardianId": "signed circulars",
  // Teaching
  "BatchTrainer.trainerId": "batches",
  "ClassSession.trainerId": "classes",
  "LessonPlan.trainerId": "lesson plans",
  "SubjectAllocation.teacherId": "subjects",
  "Homework.teacherId": "homework",
  "Section.classTeacherId": "a class section",
  "Document.trainerId": "documents",
  "Document.staffId": "documents",
  // HR
  "StaffAttendance.userId": "staff attendance",
  "LeaveRequest.userId": "leave requests",
  "LeaveRequest.coverUserId": "leave cover",
  "Appraisal.userId": "appraisals",
  "StaffDocument.userId": "documents",
  "ReportingLine.managerId": "people reporting to them",
  "ExamInvigilator.userId": "exam duties",
  // Messages and answers
  "Message.senderId": "messages",
  "ThreadParticipant.userId": "messages",
  "Announcement.authorId": "announcements",
  "Ticket.raisedById": "help tickets",
  "Ticket.assigneeId": "help tickets",
  "TicketReply.authorId": "help tickets",
  "Thread.authorId": "discussions",
  "Post.authorId": "discussions",
  "EventRsvp.userId": "event answers",
  "SurveyCompletion.userId": "survey answers",
  "SurveyResponse.respondentId": "survey answers",
  // Work done for the institute
  "Payment.recordedById": "payments they recorded",
  "Invoice.createdById": "invoices they made",
  "Discount.requestedById": "discounts they asked for",
  "Discount.decidedById": "discounts they decided",
  "Refund.requestedById": "refunds they asked for",
  "Refund.decidedById": "refunds they decided",
  "Expense.recordedById": "expenses they recorded",
  "FeeWaiver.requestedBy": "fee waivers they asked for",
  "FeeWaiver.approverId": "fee waivers they decided",
  "DayClose.cashierId": "day closings",
  "BankImport.importedBy": "bank imports",
  "FinancialYear.closedBy": "a closed financial year",
  "JournalEntry.postedBy": "journal entries",
  "PayrollRun.approvedById": "payroll they approved",
  "Attendance.markedBy": "attendance they marked",
  "StaffAttendance.editedById": "attendance they corrected",
  "LeaveRequest.decidedById": "leave they decided",
  "Appraisal.reviewerId": "appraisals they wrote",
  "Material.uploadedBy": "course materials",
  "Assignment.createdById": "assignments they set",
  "Submission.markedById": "work they marked",
  "Quiz.createdById": "quizzes they made",
  "Quiz.approvedById": "quizzes they approved",
  "QuizAnswer.markedById": "answers they marked",
  "UnitMarkSheet.enteredById": "marks they entered",
  "GradeEntry.overriddenBy": "grades they changed",
  "LessonQuestion.answeredBy": "answers to students",
  "Exam.createdById": "exams they made",
  "ExamMark.enteredById": "marks they entered",
  "ResultSheet.submittedById": "results they submitted",
  "ResultSheet.approvedById": "results they approved",
  "Certificate.issuedById": "certificates they issued",
  "Promotion.decidedBy": "promotions they decided",
  "StudentNote.authorId": "notes they wrote",
  "BehaviourEntry.recordedBy": "behaviour entries",
  "CounsellingSession.counsellorId": "counselling sessions",
  "InfirmaryVisit.seenBy": "infirmary visits",
  "Lead.counsellorId": "admission leads",
  "ApplicantNote.authorId": "notes on job applicants",
  "PostalItem.receivedBy": "post they received",
  "GatePass.approvedBy": "gate passes they approved",
  "LostFoundItem.reportedBy": "lost and found items",
  "LostFoundItem.claimedBy": "lost and found items",
  // Last, because it is the least specific: anything else they changed.
  "AuditLog.userId": "changes they made in the system",
}

/** Columns that mention a person but are settings or alerts, not history. */
export const NOT_HISTORY = [
  // The person's own link to their login.
  "Student.userId",
  "Guardian.userId",
  "StaffMember.userId",
  "Trainer.userId",
  // The sign-in account (auth_users ids, not memberships).
  "AuthSession.userId",
  "AuthAccount.userId",
  "AuthTwoFactor.userId",
  // Goes with the person; the parent stays on file.
  "StudentGuardian.studentId",
  "UserPermission.userId",
  "UserSwitch.userId",
  "UserCampus.userId",
  "Notification.userId",
  "AnnouncementRead.userId",
  "LeaderboardOptOut.studentId",
  "OnboardingTask.userId",
  "ReportingLine.userId",
  // Kept: each row also holds the email that was typed.
  "LoginHistory.userId",
  // Points at another journal entry, not a person.
  "JournalEntry.reversedById",
]

type Finder = {
  findFirst(args: { where: Record<string, unknown> }): Promise<unknown>
}

/** What this person has on record ("invoices"), or null when nothing. */
export async function findHistory(
  tx: TenantTx,
  person: { id: string; userId: string | null },
): Promise<string | null> {
  // Some columns hold the record's id, some the login's; ids never repeat.
  const ids = person.userId ? [person.id, person.userId] : [person.id]
  for (const [key, label] of Object.entries(HISTORY)) {
    const [model, column] = key.split(".") as [string, string]
    const delegate = model[0]!.toLowerCase() + model.slice(1)
    const table = (tx as unknown as Record<string, Finder>)[delegate]!
    if (await table.findFirst({ where: { [column]: { in: ids } } }))
      return label
  }
  return null
}
