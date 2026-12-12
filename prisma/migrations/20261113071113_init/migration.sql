-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('INVITED', 'ACTIVE', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "AccessLevel" AS ENUM ('FULL', 'VIEW', 'OWN', 'NONE');

-- CreateEnum
CREATE TYPE "AuthTokenType" AS ENUM ('INVITE', 'PASSWORD_RESET', 'TWO_FACTOR');

-- CreateEnum
CREATE TYPE "LoginResult" AS ENUM ('SUCCESS', 'FAILED', 'LOCKED');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('ENROLLED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('FULL_TIME', 'VISITING');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CourseStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RoomType" AS ENUM ('PHYSICAL', 'ONLINE');

-- CreateEnum
CREATE TYPE "StudyMode" AS ENUM ('FULL_TIME', 'PART_TIME', 'BLENDED');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('UPCOMING', 'RUNNING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "EnrolmentStatus" AS ENUM ('PENDING_PAYMENT', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Weekday" AS ENUM ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttendanceMark" AS ENUM ('PRESENT', 'LATE', 'ABSENT', 'EXCUSED');

-- CreateEnum
CREATE TYPE "EventAudience" AS ENUM ('EVERYONE', 'COURSE', 'BATCH', 'STAFF');

-- CreateEnum
CREATE TYPE "LessonType" AS ENUM ('VIDEO', 'READING', 'FILE', 'LINK', 'AUDIO', 'EMBED', 'PACKAGE', 'LIVE', 'ASSIGNMENT', 'QUIZ');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'MULTI_SELECT', 'FILL_IN_BLANK', 'MATCHING', 'ORDERING', 'NUMERIC', 'ESSAY', 'FILE_RESPONSE');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "QuizStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'CLOSED');

-- CreateEnum
CREATE TYPE "MarksStatus" AS ENUM ('DRAFT', 'SENT_FOR_APPROVAL', 'APPROVED', 'RETURNED');

-- CreateEnum
CREATE TYPE "AudienceKind" AS ENUM ('EVERYONE', 'ROLE', 'COURSE', 'BATCH');

-- CreateEnum
CREATE TYPE "AnnouncementStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENT');

-- CreateEnum
CREATE TYPE "TemplateChannel" AS ENUM ('EMAIL', 'SMS', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING', 'RESOLVED');

-- CreateEnum
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- CreateEnum
CREATE TYPE "RsvpAnswer" AS ENUM ('GOING', 'MAYBE', 'NOT_GOING');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('PKR', 'SAR', 'EUR');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InstalmentStatus" AS ENUM ('DUE', 'PARTIAL', 'PAID', 'OVERDUE', 'WAIVED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'ONLINE');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DiscountKind" AS ENUM ('SIBLING', 'MERIT', 'NEED_BASED', 'STAFF', 'OTHER');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID');

-- CreateEnum
CREATE TYPE "ExamType" AS ENUM ('WRITTEN', 'PRACTICAL', 'VIVA', 'PRESENTATION');

-- CreateEnum
CREATE TYPE "ExamStatus" AS ENUM ('SCHEDULED', 'MARKING', 'SUBMITTED', 'APPROVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ResultStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'RETURNED', 'APPROVED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ExternalExamStatus" AS ENUM ('REGISTERED', 'BOOKED', 'SAT', 'RESULT_RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CertificateStatus" AS ENUM ('VALID', 'CANCELLED', 'REPLACED');

-- CreateEnum
CREATE TYPE "StaffAttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE', 'HOLIDAY');

-- CreateEnum
CREATE TYPE "LeaveType" AS ENUM ('ANNUAL', 'CASUAL', 'SICK', 'UNPAID');

-- CreateEnum
CREATE TYPE "LeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ContractKind" AS ENUM ('PERMANENT', 'FIXED_TERM', 'VISITING');

-- CreateEnum
CREATE TYPE "PayBasis" AS ENUM ('MONTHLY', 'HOURLY');

-- CreateEnum
CREATE TYPE "PayrollStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID');

-- CreateEnum
CREATE TYPE "InstituteType" AS ENUM ('ACADEMY', 'SCHOOL', 'COLLEGE', 'COACHING', 'CORPORATE');

-- CreateEnum
CREATE TYPE "TenantStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ModuleSource" AS ENUM ('PLAN', 'ADDON', 'MANUAL');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CustomFieldType" AS ENUM ('TEXT', 'NUMBER', 'DATE', 'SELECT', 'CHECKBOX');

-- CreateEnum
CREATE TYPE "IntegrationStatus" AS ENUM ('CONNECTED', 'NOT_CONNECTED', 'NEEDS_ATTENTION');

-- CreateEnum
CREATE TYPE "RollMark" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'LEAVE');

-- CreateEnum
CREATE TYPE "PromotionOutcome" AS ENUM ('PROMOTE', 'DETAIN', 'GRADUATE');

-- CreateEnum
CREATE TYPE "ParentLeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PackageKind" AS ENUM ('SCORM', 'XAPI', 'H5P');

-- CreateEnum
CREATE TYPE "ReleaseKind" AS ENUM ('IMMEDIATELY', 'ON_DATE', 'AFTER_PREVIOUS');

-- CreateEnum
CREATE TYPE "CompletionRule" AS ENUM ('VIEWED', 'TIME_SPENT', 'QUIZ_PASSED');

-- CreateEnum
CREATE TYPE "ReviewMode" AS ENUM ('ANSWERS_AND_MARKS', 'MARKS_ONLY', 'NOTHING');

-- CreateEnum
CREATE TYPE "AttemptEventKind" AS ENUM ('TAB_SWITCH', 'FULLSCREEN_EXIT');

-- CreateEnum
CREATE TYPE "GradeSource" AS ENUM ('ASSIGNMENT', 'QUIZ', 'MANUAL');

-- CreateEnum
CREATE TYPE "PointKind" AS ENUM ('LESSON', 'QUIZ', 'ASSIGNMENT', 'POST', 'ANSWER_ACCEPTED', 'STREAK_DAY');

-- CreateEnum
CREATE TYPE "MeetingProvider" AS ENUM ('ZOOM', 'GOOGLE_MEET', 'TEAMS');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('VIDEO', 'PDF', 'IMAGE', 'AUDIO', 'SLIDES');

-- CreateEnum
CREATE TYPE "SurveyQuestionKind" AS ENUM ('RATING', 'CHOICE', 'TEXT');

-- CreateEnum
CREATE TYPE "CouponKind" AS ENUM ('PERCENT', 'AMOUNT');

-- CreateEnum
CREATE TYPE "StoreOrderStatus" AS ENUM ('PENDING', 'PAID', 'REFUNDED');

-- CreateEnum
CREATE TYPE "LeadStage" AS ENUM ('NEW', 'CONTACTED', 'VISIT', 'APPLIED', 'TEST', 'OFFER', 'ENROLLED', 'LOST');

-- CreateEnum
CREATE TYPE "LeadActivityKind" AS ENUM ('CALL', 'SMS', 'EMAIL', 'VISIT', 'NOTE', 'STAGE');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('SUBMITTED', 'REVIEW', 'TEST', 'OFFER', 'REJECTED', 'ENROLLED');

-- CreateEnum
CREATE TYPE "Direction" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "ComplaintKind" AS ENUM ('COMPLAINT', 'SUGGESTION');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "LostFoundKind" AS ENUM ('LOST', 'FOUND');

-- CreateEnum
CREATE TYPE "FeeFrequency" AS ENUM ('MONTHLY', 'TERM', 'ONCE');

-- CreateEnum
CREATE TYPE "ChallanStatus" AS ENUM ('UNPAID', 'PAID', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ScholarshipKind" AS ENUM ('MERIT', 'NEED', 'SPORTS', 'OTHER');

-- CreateEnum
CREATE TYPE "FineStatus" AS ENUM ('UNPAID', 'PAID', 'WAIVED');

-- CreateEnum
CREATE TYPE "PaymentGateway" AS ENUM ('JAZZCASH', 'EASYPAISA', 'CARD', 'STRIPE');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "CostCentreKind" AS ENUM ('CAMPUS', 'DEPARTMENT');

-- CreateEnum
CREATE TYPE "VoucherKind" AS ENUM ('JV', 'CPV', 'CRV', 'BPV', 'BRV');

-- CreateEnum
CREATE TYPE "EntrySource" AS ENUM ('FEES', 'EXPENSES', 'PAYROLL', 'DEPRECIATION', 'BILLS', 'MANUAL', 'YEAR_CLOSE');

-- CreateEnum
CREATE TYPE "BillStatus" AS ENUM ('OPEN', 'PART_PAID', 'PAID');

-- CreateEnum
CREATE TYPE "DepreciationMethod" AS ENUM ('STRAIGHT_LINE', 'REDUCING_BALANCE');

-- CreateEnum
CREATE TYPE "CopyStatus" AS ENUM ('AVAILABLE', 'ON_LOAN', 'RESERVED', 'MISSING', 'DAMAGED');

-- CreateEnum
CREATE TYPE "MemberKind" AS ENUM ('STUDENT', 'STAFF');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('WAITING', 'READY', 'COLLECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VisitOutcome" AS ENUM ('BACK_TO_CLASS', 'RESTED', 'SENT_HOME', 'REFERRED_TO_HOSPITAL');

-- CreateEnum
CREATE TYPE "BehaviourKind" AS ENUM ('MERIT', 'INCIDENT');

-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('FULL_TIME', 'PART_TIME', 'VISITING');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ApplicantStage" AS ENUM ('APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AppraisalStatus" AS ENUM ('DUE', 'DRAFT', 'COMPLETED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "phone" VARCHAR(32),
    "password_hash" VARCHAR(255),
    "status" "UserStatus" NOT NULL DEFAULT 'INVITED',
    "role_id" TEXT NOT NULL,
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "two_factor_secret" VARCHAR(255),
    "locale" VARCHAR(5),
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "description" VARCHAR(255),
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "label" VARCHAR(80) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "permission_id" TEXT NOT NULL,
    "level" "AccessLevel" NOT NULL DEFAULT 'NONE',

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_permissions" (
    "user_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "permission_id" TEXT NOT NULL,
    "level" "AccessLevel" NOT NULL,

    CONSTRAINT "user_permissions_pkey" PRIMARY KEY ("user_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_switches" (
    "user_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "enabled" BOOLEAN NOT NULL,

    CONSTRAINT "user_switches_pkey" PRIMARY KEY ("user_id","key")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_agent" VARCHAR(255),
    "ip" VARCHAR(45),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "AuthTokenType" NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_history" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT,
    "login" VARCHAR(191) NOT NULL,
    "result" "LoginResult" NOT NULL,
    "used_two_factor" BOOLEAN NOT NULL DEFAULT false,
    "ip" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "location" VARCHAR(120),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT,
    "action" VARCHAR(40) NOT NULL,
    "module" VARCHAR(40) NOT NULL,
    "record_type" VARCHAR(60) NOT NULL,
    "record_id" VARCHAR(64) NOT NULL,
    "summary" VARCHAR(255) NOT NULL,
    "changes" JSONB,
    "ip" VARCHAR(45),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "student_no" VARCHAR(20) NOT NULL,
    "user_id" TEXT,
    "name" VARCHAR(120) NOT NULL,
    "father_name" VARCHAR(120) NOT NULL,
    "gender" "Gender" NOT NULL,
    "date_of_birth" DATE NOT NULL,
    "id_number" VARCHAR(20) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "city" VARCHAR(80) NOT NULL,
    "country" VARCHAR(80) NOT NULL,
    "photo_url" VARCHAR(255),
    "status" "StudentStatus" NOT NULL DEFAULT 'ENROLLED',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guardians" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "email" VARCHAR(191),

    CONSTRAINT "guardians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_guardians" (
    "student_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "guardian_id" TEXT NOT NULL,
    "relation" VARCHAR(20) NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT true,
    "portal_access" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("student_id","guardian_id")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "user_id" TEXT,
    "name" VARCHAR(120) NOT NULL,
    "designation" VARCHAR(80) NOT NULL,
    "department" VARCHAR(40) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "status" "EmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "joined_on" DATE NOT NULL,
    "contract_end" DATE,
    "salary" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainers" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "user_id" TEXT,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "qualification" VARCHAR(120) NOT NULL,
    "subjects" VARCHAR(255) NOT NULL,
    "contract_type" "ContractType" NOT NULL,
    "rate_per_hour" DECIMAL(10,2) NOT NULL,
    "monthly_salary" DECIMAL(12,2),
    "city" VARCHAR(80),
    "status" "EmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "joined_on" DATE NOT NULL,

    CONSTRAINT "trainers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "file_url" VARCHAR(255) NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'PENDING',
    "student_id" TEXT,
    "staff_id" TEXT,
    "trainer_id" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academies" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "time_zone" VARCHAR(40) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,

    CONSTRAINT "academies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programmes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "level" SMALLINT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "short_name" VARCHAR(30) NOT NULL,
    "equivalent" VARCHAR(120) NOT NULL,
    "duration" VARCHAR(40) NOT NULL,
    "progression" VARCHAR(160) NOT NULL,

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "programme_id" TEXT NOT NULL,
    "academy_id" TEXT NOT NULL,
    "pathway" VARCHAR(80) NOT NULL,
    "credits" SMALLINT NOT NULL,
    "units" JSONB NOT NULL,
    "status" "CourseStatus" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intakes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_open" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "intakes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "name" VARCHAR(80) NOT NULL,
    "type" "RoomType" NOT NULL,
    "capacity" SMALLINT NOT NULL,
    "location" VARCHAR(120) NOT NULL,
    "join_url" VARCHAR(255),
    "features" JSONB,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "code" VARCHAR(40) NOT NULL,
    "course_id" TEXT NOT NULL,
    "intake_id" TEXT NOT NULL,
    "room_id" TEXT,
    "mode" "StudyMode" NOT NULL,
    "capacity" SMALLINT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'UPCOMING',

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_trainers" (
    "batch_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "trainer_id" TEXT NOT NULL,
    "is_main" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "batch_trainers_pkey" PRIMARY KEY ("batch_id","trainer_id")
);

-- CreateTable
CREATE TABLE "enrolments" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "enrolled_on" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "EnrolmentStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',

    CONSTRAINT "enrolments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_slots" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "room_id" TEXT,
    "weekday" "Weekday" NOT NULL,
    "start_time" CHAR(5) NOT NULL,
    "end_time" CHAR(5) NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,

    CONSTRAINT "timetable_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_sessions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "slot_id" TEXT,
    "room_id" TEXT,
    "trainer_id" TEXT,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "topic" VARCHAR(200) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "join_url" VARCHAR(255),
    "recording_url" VARCHAR(255),
    "notes" TEXT,
    "cancel_reason" VARCHAR(255),
    "rescheduled_from" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "class_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance" (
    "session_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "mark" "AttendanceMark" NOT NULL,
    "marked_by" TEXT,
    "marked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("session_id","student_id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "location" VARCHAR(160),
    "audience" "EventAudience" NOT NULL DEFAULT 'EVERYONE',
    "audience_ref" VARCHAR(40),
    "needs_rsvp" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "date" DATE NOT NULL,
    "name" VARCHAR(120) NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "module" VARCHAR(160) NOT NULL,
    "position" SMALLINT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "type" "LessonType" NOT NULL,
    "body" TEXT,
    "url" VARCHAR(255),
    "file_url" VARCHAR(255),
    "duration" VARCHAR(20),
    "published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_progress" (
    "lesson_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("lesson_id","student_id")
);

-- CreateTable
CREATE TABLE "materials" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "kind" VARCHAR(30) NOT NULL,
    "file_url" VARCHAR(255) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "uploaded_by" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "unit" VARCHAR(160) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "instructions" TEXT NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "max_marks" SMALLINT NOT NULL DEFAULT 100,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submissions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "assignment_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "file_url" VARCHAR(255) NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "marks" SMALLINT,
    "feedback" TEXT,
    "marked_by_id" TEXT,
    "marked_at" TIMESTAMP(3),

    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_bank" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "unit" VARCHAR(160) NOT NULL,
    "type" "QuestionType" NOT NULL,
    "text" TEXT NOT NULL,
    "options" JSONB,
    "answer_index" SMALLINT,
    "data" JSONB,
    "marks" SMALLINT NOT NULL,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'MEDIUM',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quizzes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "time_limit_minutes" SMALLINT NOT NULL,
    "max_attempts" SMALLINT NOT NULL DEFAULT 1,
    "opens_at" TIMESTAMP(3) NOT NULL,
    "closes_at" TIMESTAMP(3) NOT NULL,
    "shuffle" BOOLEAN NOT NULL DEFAULT false,
    "results_immediate" BOOLEAN NOT NULL DEFAULT true,
    "status" "QuizStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by_id" TEXT,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),

    CONSTRAINT "quizzes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "quiz_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "question_id" TEXT NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("quiz_id","question_id")
);

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "attempt_no" SMALLINT NOT NULL DEFAULT 1,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMP(3),
    "score" SMALLINT,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_answers" (
    "attempt_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "question_id" TEXT NOT NULL,
    "option_index" SMALLINT,
    "text" TEXT,
    "marks" SMALLINT,

    CONSTRAINT "quiz_answers_pkey" PRIMARY KEY ("attempt_id","question_id")
);

-- CreateTable
CREATE TABLE "unit_mark_sheets" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "unit" VARCHAR(160) NOT NULL,
    "status" "MarksStatus" NOT NULL DEFAULT 'DRAFT',
    "entered_by_id" TEXT,
    "review_note" VARCHAR(255),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unit_mark_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_marks" (
    "sheet_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "score" SMALLINT NOT NULL,
    "feedback" TEXT,

    CONSTRAINT "unit_marks_pkey" PRIMARY KEY ("sheet_id","student_id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "audience" "AudienceKind" NOT NULL,
    "audience_ref" VARCHAR(40),
    "channels" JSONB NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'DRAFT',
    "send_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_reads" (
    "announcement_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_reads_pkey" PRIMARY KEY ("announcement_id","user_id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "detail" VARCHAR(255),
    "link" VARCHAR(255),
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_rules" (
    "key" VARCHAR(40) NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "timing" VARCHAR(80) NOT NULL,
    "channels" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "template_id" TEXT,

    CONSTRAINT "notification_rules_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "channel" "TemplateChannel" NOT NULL,
    "subject" VARCHAR(200),
    "body" TEXT NOT NULL,
    "variables" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_threads" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_threads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thread_participants" (
    "thread_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "last_read_at" TIMESTAMP(3),

    CONSTRAINT "thread_participants_pkey" PRIMARY KEY ("thread_id","user_id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "thread_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "category" VARCHAR(40) NOT NULL,
    "priority" "TicketPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "raised_by_id" TEXT NOT NULL,
    "assignee_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_replies" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "ticket_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_replies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_rsvps" (
    "event_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "answer" "RsvpAnswer" NOT NULL,
    "attended" BOOLEAN,
    "answered" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_rsvps_pkey" PRIMARY KEY ("event_id","user_id")
);

-- CreateTable
CREATE TABLE "fee_plans" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'PKR',
    "admission" DECIMAL(12,2) NOT NULL,
    "tuition" DECIMAL(12,2) NOT NULL,
    "exam" DECIMAL(12,2) NOT NULL,
    "schedule" JSONB NOT NULL,
    "late_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "grace_days" SMALLINT NOT NULL DEFAULT 7,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "number" VARCHAR(20) NOT NULL,
    "student_id" TEXT NOT NULL,
    "enrolment_id" TEXT,
    "fee_plan_id" TEXT,
    "currency" "Currency" NOT NULL DEFAULT 'PKR',
    "lines" JSONB NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "late_fees" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "issued_on" DATE NOT NULL,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instalments" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "seq" SMALLINT NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "due_on" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "late_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "InstalmentStatus" NOT NULL DEFAULT 'DUE',
    "reminded_at" TIMESTAMP(3),

    CONSTRAINT "instalments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "invoice_id" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'PKR',
    "method" "PaymentMethod" NOT NULL,
    "reference" VARCHAR(80),
    "paid_on" DATE NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "payment_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "instalment_id" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("payment_id","instalment_id")
);

-- CreateTable
CREATE TABLE "receipts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "payment_id" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_at" TIMESTAMP(3),

    CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discounts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "kind" "DiscountKind" NOT NULL,
    "percent" DECIMAL(5,2),
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" TEXT NOT NULL,
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "payment_id" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "method" "PaymentMethod",
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" TEXT NOT NULL,
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "paid_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "number" VARCHAR(20) NOT NULL,
    "category" VARCHAR(40) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "vendor" VARCHAR(120),
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'PKR',
    "method" "PaymentMethod" NOT NULL,
    "spent_on" DATE NOT NULL,
    "receipt_url" VARCHAR(255),
    "status" "ApprovalStatus" NOT NULL DEFAULT 'APPROVED',
    "recorded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_rules" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "programme_id" TEXT,
    "grade" VARCHAR(30) NOT NULL,
    "min_score" SMALLINT NOT NULL,
    "passing" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" SMALLINT NOT NULL DEFAULT 0,

    CONSTRAINT "grade_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "batch_id" TEXT NOT NULL,
    "unit" VARCHAR(160) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "type" "ExamType" NOT NULL DEFAULT 'WRITTEN',
    "date" DATE NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "room_id" TEXT,
    "max_marks" SMALLINT NOT NULL DEFAULT 100,
    "weight" SMALLINT NOT NULL DEFAULT 40,
    "status" "ExamStatus" NOT NULL DEFAULT 'SCHEDULED',
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_invigilators" (
    "exam_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "exam_invigilators_pkey" PRIMARY KEY ("exam_id","user_id")
);

-- CreateTable
CREATE TABLE "exam_marks" (
    "exam_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "marks" DECIMAL(6,2),
    "absent" BOOLEAN NOT NULL DEFAULT false,
    "remarks" VARCHAR(255),
    "entered_by_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_marks_pkey" PRIMARY KEY ("exam_id","student_id")
);

-- CreateTable
CREATE TABLE "result_sheets" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "unit" VARCHAR(160) NOT NULL,
    "status" "ResultStatus" NOT NULL DEFAULT 'DRAFT',
    "submitted_by_id" TEXT,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "return_note" VARCHAR(255),

    CONSTRAINT "result_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "results" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "sheet_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "coursework" DECIMAL(5,2) NOT NULL,
    "exam" DECIMAL(5,2),
    "final" DECIMAL(5,2) NOT NULL,
    "grade" VARCHAR(30) NOT NULL,
    "credits" SMALLINT NOT NULL DEFAULT 15,

    CONSTRAINT "results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_exams" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT,
    "candidate_name" VARCHAR(120),
    "body" VARCHAR(40) NOT NULL,
    "exam" VARCHAR(120) NOT NULL,
    "test_date" DATE,
    "centre" VARCHAR(120),
    "booking_ref" VARCHAR(40),
    "fee" DECIMAL(12,2) NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'PKR',
    "status" "ExternalExamStatus" NOT NULL DEFAULT 'REGISTERED',
    "result" VARCHAR(60),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "external_exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_templates" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "heading" VARCHAR(160) NOT NULL,
    "body" TEXT NOT NULL,
    "accent" VARCHAR(20) NOT NULL,
    "signatories" JSONB NOT NULL,
    "show_qr" BOOLEAN NOT NULL DEFAULT true,
    "need_results" BOOLEAN NOT NULL DEFAULT true,
    "need_attendance" BOOLEAN NOT NULL DEFAULT true,
    "need_fees" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(24) NOT NULL,
    "template_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "student_name" VARCHAR(120) NOT NULL,
    "course" VARCHAR(160) NOT NULL,
    "award" VARCHAR(60),
    "issued_on" DATE NOT NULL,
    "issued_by_id" TEXT NOT NULL,
    "status" "CertificateStatus" NOT NULL DEFAULT 'VALID',
    "cancel_reason" VARCHAR(255),
    "replaces_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "campus_id" VARCHAR(30),
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "check_in" VARCHAR(5),
    "check_out" VARCHAR(5),
    "status" "StaffAttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "source" VARCHAR(12) NOT NULL DEFAULT 'web',
    "note" VARCHAR(255),
    "edited_by_id" TEXT,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "LeaveType" NOT NULL,
    "from_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "days" DECIMAL(4,1) NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "cover_user_id" TEXT,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decision_note" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" "ContractKind" NOT NULL,
    "designation" VARCHAR(80) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "pay_basis" "PayBasis" NOT NULL DEFAULT 'MONTHLY',
    "salary" DECIMAL(12,2),
    "hourly_rate" DECIMAL(10,2),
    "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notice_days" SMALLINT NOT NULL DEFAULT 30,
    "leave_policy" JSONB NOT NULL,
    "file_url" VARCHAR(255),
    "signed_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_runs" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "month" DATE NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "paid_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslips" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "run_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "pay_basis" "PayBasis" NOT NULL,
    "hours" DECIMAL(6,1),
    "rate" DECIMAL(10,2),
    "basic" DECIMAL(12,2) NOT NULL,
    "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "adjustments" JSONB NOT NULL,
    "tax" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gross" DECIMAL(12,2) NOT NULL,
    "net" DECIMAL(12,2) NOT NULL,
    "bank_account" VARCHAR(40),

    CONSTRAINT "payslips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenants" (
    "id" VARCHAR(30) NOT NULL,
    "slug" VARCHAR(40) NOT NULL,
    "type" "InstituteType" NOT NULL,
    "status" "TenantStatus" NOT NULL DEFAULT 'TRIAL',
    "plan_id" VARCHAR(20) NOT NULL,
    "branding" JSONB NOT NULL,
    "settings" JSONB NOT NULL,
    "limits" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campuses" (
    "id" VARCHAR(30) NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "city" VARCHAR(60) NOT NULL,
    "currency" VARCHAR(3),
    "time_zone" VARCHAR(40),

    CONSTRAINT "campuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_campuses" (
    "user_id" TEXT NOT NULL,
    "campus_id" VARCHAR(30) NOT NULL,

    CONSTRAINT "user_campuses_pkey" PRIMARY KEY ("user_id","campus_id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" VARCHAR(20) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "price_per_student" DECIMAL(10,2) NOT NULL,
    "minimum" DECIMAL(12,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_modules" (
    "plan_id" VARCHAR(20) NOT NULL,
    "module_id" VARCHAR(30) NOT NULL,

    CONSTRAINT "plan_modules_pkey" PRIMARY KEY ("plan_id","module_id")
);

-- CreateTable
CREATE TABLE "tenant_modules" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "module_id" VARCHAR(30) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source" "ModuleSource" NOT NULL DEFAULT 'PLAN',

    CONSTRAINT "tenant_modules_pkey" PRIMARY KEY ("tenant_id","module_id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "plan_id" VARCHAR(20) NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "seats" INTEGER NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_fields" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "entity" VARCHAR(20) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "type" "CustomFieldType" NOT NULL,
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "show_on_profile" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "custom_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_field_values" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "field_id" TEXT NOT NULL,
    "record_id" VARCHAR(40) NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "custom_field_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_roles" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "key" VARCHAR(60) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "base_role" VARCHAR(30) NOT NULL,
    "permissions" JSONB NOT NULL,

    CONSTRAINT "custom_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "term_overrides" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "term_key" VARCHAR(30) NOT NULL,
    "value" VARCHAR(60) NOT NULL,

    CONSTRAINT "term_overrides_pkey" PRIMARY KEY ("tenant_id","term_key")
);

-- CreateTable
CREATE TABLE "academic_levels" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "label" VARCHAR(60) NOT NULL,

    CONSTRAINT "academic_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_integrations" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "status" "IntegrationStatus" NOT NULL DEFAULT 'NOT_CONNECTED',
    "settings" JSONB,
    "connected_at" TIMESTAMP(3),

    CONSTRAINT "tenant_integrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "id_formats" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "kind" VARCHAR(20) NOT NULL,
    "pattern" VARCHAR(60) NOT NULL,
    "padding" INTEGER NOT NULL DEFAULT 4,
    "next_seq" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "id_formats_pkey" PRIMARY KEY ("tenant_id","kind")
);

-- CreateTable
CREATE TABLE "setup_progress" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "step" VARCHAR(20) NOT NULL,
    "done_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setup_progress_pkey" PRIMARY KEY ("tenant_id","step")
);

-- CreateTable
CREATE TABLE "academic_sessions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "academic_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "terms" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "session_id" TEXT NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_classes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "level" INTEGER NOT NULL,
    "campus_id" VARCHAR(30),

    CONSTRAINT "school_classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "class_id" TEXT NOT NULL,
    "name" VARCHAR(10) NOT NULL,
    "class_teacher_id" TEXT,
    "room_id" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 30,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "code" VARCHAR(12) NOT NULL,
    "is_elective" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_allocations" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "section_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "teacher_id" TEXT NOT NULL,

    CONSTRAINT "subject_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_sections" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "roll_no" INTEGER NOT NULL,

    CONSTRAINT "student_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_attendance" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "section_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "mark" "RollMark" NOT NULL,
    "note" VARCHAR(200),

    CONSTRAINT "daily_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "section_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "details" TEXT NOT NULL,
    "set_on" DATE NOT NULL,
    "due_on" DATE NOT NULL,

    CONSTRAINT "homework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework_submissions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "homework_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "submitted_on" DATE NOT NULL,
    "remark" VARCHAR(200),

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "term_marks" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "term_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "obtained" DECIMAL(6,2) NOT NULL,
    "max" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "term_marks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_cards" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "term_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "position" INTEGER,
    "teacher_remark" VARCHAR(300),
    "principal_remark" VARCHAR(300),
    "published_at" TIMESTAMP(3),

    CONSTRAINT "report_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "session_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "from_section_id" TEXT NOT NULL,
    "to_class_id" TEXT,
    "outcome" "PromotionOutcome" NOT NULL,
    "reason" VARCHAR(200) NOT NULL,
    "decided_by" TEXT NOT NULL,
    "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_leave_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "guardian_id" TEXT NOT NULL,
    "from_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "status" "ParentLeaveStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "circulars" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "body" TEXT NOT NULL,
    "audience" JSONB NOT NULL,
    "needs_ack" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),

    CONSTRAINT "circulars_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "circular_acks" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "circular_id" TEXT NOT NULL,
    "guardian_id" TEXT NOT NULL,
    "acked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "circular_acks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_versions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "notes" VARCHAR(300),
    "published_at" TIMESTAMP(3),

    CONSTRAINT "course_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_packages" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "kind" "PackageKind" NOT NULL,
    "file_key" VARCHAR(255) NOT NULL,
    "launch_path" VARCHAR(255) NOT NULL,
    "version" VARCHAR(20),

    CONSTRAINT "lesson_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_rules" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "release_kind" "ReleaseKind" NOT NULL DEFAULT 'IMMEDIATELY',
    "release_date" DATE,
    "completion" "CompletionRule" NOT NULL DEFAULT 'VIEWED',
    "minutes" INTEGER,

    CONSTRAINT "lesson_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_prerequisites" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "requires_lesson_id" TEXT NOT NULL,

    CONSTRAINT "lesson_prerequisites_pkey" PRIMARY KEY ("lesson_id","requires_lesson_id")
);

-- CreateTable
CREATE TABLE "lesson_views" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL DEFAULT 0,
    "last_position" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learner_notes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "at_seconds" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learner_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_questions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "answer" TEXT,
    "answered_by" TEXT,
    "answered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_pools" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "draw" INTEGER NOT NULL,

    CONSTRAINT "question_pools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_pool_items" (
    "pool_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,

    CONSTRAINT "question_pool_items_pkey" PRIMARY KEY ("pool_id","question_id")
);

-- CreateTable
CREATE TABLE "quiz_sections" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "quiz_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_settings" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "negative_fraction" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "per_question_seconds" INTEGER,
    "review_mode" "ReviewMode" NOT NULL DEFAULT 'ANSWERS_AND_MARKS',
    "lockdown" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "quiz_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_accommodations" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "extra_minutes" INTEGER NOT NULL,

    CONSTRAINT "quiz_accommodations_pkey" PRIMARY KEY ("quiz_id","student_id")
);

-- CreateTable
CREATE TABLE "attempt_events" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "attempt_id" TEXT NOT NULL,
    "kind" "AttemptEventKind" NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempt_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rubrics" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "criteria" JSONB NOT NULL,

    CONSTRAINT "rubrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rubric_scores" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "submission_id" TEXT NOT NULL,
    "rubric_id" TEXT NOT NULL,
    "picks" JSONB NOT NULL,
    "score" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "rubric_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gradebook_categories" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "batch_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "weight" INTEGER NOT NULL,

    CONSTRAINT "gradebook_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_items" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "category_id" TEXT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "max" DECIMAL(6,2) NOT NULL,
    "source_kind" "GradeSource" NOT NULL DEFAULT 'MANUAL',
    "source_id" TEXT,

    CONSTRAINT "grade_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_entries" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "item_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "score" DECIMAL(6,2) NOT NULL,
    "override_reason" VARCHAR(300),
    "overridden_by" TEXT,

    CONSTRAINT "grade_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "forums" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "title" VARCHAR(120) NOT NULL,

    CONSTRAINT "forums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "threads" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "forum_id" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "author_id" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "accepted_post_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "threads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "thread_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "mentions" JSONB,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_paths" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "certificate_title" VARCHAR(160) NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "learning_paths_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "path_courses" (
    "path_id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "path_courses_pkey" PRIMARY KEY ("path_id","course_id")
);

-- CreateTable
CREATE TABLE "path_enrolments" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "path_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "certified_at" TIMESTAMP(3),

    CONSTRAINT "path_enrolments_pkey" PRIMARY KEY ("path_id","student_id")
);

-- CreateTable
CREATE TABLE "point_events" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "kind" "PointKind" NOT NULL,
    "points" INTEGER NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "point_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badges" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(200) NOT NULL,
    "rule" JSONB NOT NULL,

    CONSTRAINT "badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badge_awards" (
    "badge_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "awarded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "badge_awards_pkey" PRIMARY KEY ("badge_id","student_id")
);

-- CreateTable
CREATE TABLE "leaderboard_opt_outs" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leaderboard_opt_outs_pkey" PRIMARY KEY ("tenant_id","student_id")
);

-- CreateTable
CREATE TABLE "live_sessions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "session_id" TEXT NOT NULL,
    "provider" "MeetingProvider" NOT NULL,
    "join_url" VARCHAR(255) NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "live_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "join_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "live_session_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "joined_at" TIMESTAMP(3) NOT NULL,
    "left_at" TIMESTAMP(3),

    CONSTRAINT "join_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recordings" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "session_id" TEXT,
    "title" VARCHAR(200) NOT NULL,
    "duration_s" INTEGER NOT NULL,
    "file_key" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recordings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_folders" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "parent_id" TEXT,

    CONSTRAINT "media_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_items" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "folder_id" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "file_key" VARCHAR(255) NOT NULL,
    "tags" JSONB,

    CONSTRAINT "media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_usages" (
    "item_id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,

    CONSTRAINT "media_usages_pkey" PRIMARY KEY ("item_id","lesson_id")
);

-- CreateTable
CREATE TABLE "syllabus_topics" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "unit" VARCHAR(160) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "syllabus_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_plans" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "trainer_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "week_start" DATE NOT NULL,
    "notes" TEXT,

    CONSTRAINT "lesson_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_plan_topics" (
    "plan_id" TEXT NOT NULL,
    "topic_id" TEXT NOT NULL,
    "taught_at" TIMESTAMP(3),

    CONSTRAINT "lesson_plan_topics_pkey" PRIMARY KEY ("plan_id","topic_id")
);

-- CreateTable
CREATE TABLE "surveys" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "audience" JSONB NOT NULL,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "opens" DATE NOT NULL,
    "closes" DATE NOT NULL,

    CONSTRAINT "surveys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "survey_questions" (
    "id" TEXT NOT NULL,
    "survey_id" TEXT NOT NULL,
    "kind" "SurveyQuestionKind" NOT NULL,
    "text" VARCHAR(300) NOT NULL,
    "options" JSONB,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "survey_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "survey_responses" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "survey_id" TEXT NOT NULL,
    "respondent_id" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survey_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "survey_answers" (
    "response_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "survey_answers_pkey" PRIMARY KEY ("response_id","question_id")
);

-- CreateTable
CREATE TABLE "store_listings" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "blurb" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "seats" INTEGER,

    CONSTRAINT "store_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_coupons" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "kind" "CouponKind" NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,
    "min_order" DECIMAL(12,2),
    "expires" DATE,
    "uses_left" INTEGER,

    CONSTRAINT "store_coupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_orders" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "buyer_name" VARCHAR(120) NOT NULL,
    "buyer_email" VARCHAR(191) NOT NULL,
    "coupon_code" VARCHAR(40),
    "total" DECIMAL(12,2) NOT NULL,
    "status" "StoreOrderStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_order_lines" (
    "order_id" TEXT NOT NULL,
    "listing_id" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "store_order_lines_pkey" PRIMARY KEY ("order_id","listing_id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(191),
    "course_id" TEXT,
    "source" VARCHAR(30) NOT NULL,
    "stage" "LeadStage" NOT NULL DEFAULT 'NEW',
    "counsellor_id" TEXT NOT NULL,
    "campaign" VARCHAR(120),
    "lost_reason" VARCHAR(200),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_activities" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "kind" "LeadActivityKind" NOT NULL,
    "body" TEXT NOT NULL,
    "by" VARCHAR(120) NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "due_on" DATE NOT NULL,
    "note" VARCHAR(300) NOT NULL,
    "done_at" TIMESTAMP(3),

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "lead_id" TEXT,
    "number" VARCHAR(30) NOT NULL,
    "course_id" TEXT NOT NULL,
    "applicant" JSONB NOT NULL,
    "guardian" JSONB NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_documents" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "kind" VARCHAR(60) NOT NULL,
    "file_key" VARCHAR(300) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "application_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entrance_tests" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "course_id" TEXT,
    "max" INTEGER NOT NULL,
    "pass_percent" INTEGER NOT NULL,

    CONSTRAINT "entrance_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_slots" (
    "id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "room" VARCHAR(60) NOT NULL,
    "capacity" INTEGER NOT NULL,

    CONSTRAINT "test_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_results" (
    "slot_id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "score" DECIMAL(6,2),
    "attended" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "test_results_pkey" PRIMARY KEY ("slot_id","application_id")
);

-- CreateTable
CREATE TABLE "interviews" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "panel" JSONB NOT NULL,
    "notes" TEXT,
    "outcome" VARCHAR(30),

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offers" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "sent_on" DATE NOT NULL,
    "deadline" DATE NOT NULL,
    "fee_plan_id" TEXT,
    "response" VARCHAR(20),
    "responded_at" TIMESTAMP(3),

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitors" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "purpose" VARCHAR(200) NOT NULL,
    "to_meet" VARCHAR(120) NOT NULL,
    "in_at" TIMESTAMP(3) NOT NULL,
    "out_at" TIMESTAMP(3),
    "badge_no" VARCHAR(20) NOT NULL,
    "photo_key" VARCHAR(300),

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "direction" "Direction" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "purpose" VARCHAR(200) NOT NULL,
    "notes" TEXT NOT NULL,
    "follow_up_on" DATE,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "by" VARCHAR(120) NOT NULL,

    CONSTRAINT "call_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "postal_items" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "direction" "Direction" NOT NULL,
    "ref" VARCHAR(30) NOT NULL,
    "from_to" VARCHAR(200) NOT NULL,
    "courier" VARCHAR(60),
    "tracking" VARCHAR(60),
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_by" VARCHAR(120),

    CONSTRAINT "postal_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gate_passes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "reason" VARCHAR(200) NOT NULL,
    "date" DATE NOT NULL,
    "from_time" VARCHAR(5) NOT NULL,
    "until_time" VARCHAR(5) NOT NULL,
    "approved_by" VARCHAR(120) NOT NULL,
    "returned_at" TIMESTAMP(3),

    CONSTRAINT "gate_passes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "kind" "ComplaintKind" NOT NULL,
    "from_name" VARCHAR(120) NOT NULL,
    "from_role" VARCHAR(20) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'OPEN',
    "assigned_to" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_found_items" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "kind" "LostFoundKind" NOT NULL,
    "item" VARCHAR(120) NOT NULL,
    "place" VARCHAR(120) NOT NULL,
    "date" DATE NOT NULL,
    "reported_by" VARCHAR(120) NOT NULL,
    "claimed_by" VARCHAR(120),
    "claimed_at" TIMESTAMP(3),

    CONSTRAINT "lost_found_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_heads" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "account_code" VARCHAR(20),

    CONSTRAINT "fee_heads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_structures" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "session_id" TEXT,
    "class_id" TEXT,
    "course_id" TEXT,
    "term" VARCHAR(40),
    "campus_id" TEXT,

    CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_structure_lines" (
    "id" TEXT NOT NULL,
    "structure_id" TEXT NOT NULL,
    "head" VARCHAR(60) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "frequency" "FeeFrequency" NOT NULL,

    CONSTRAINT "fee_structure_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challans" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "period" VARCHAR(40) NOT NULL,
    "lines" JSONB NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "late_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "due_on" DATE NOT NULL,
    "valid_until" DATE NOT NULL,
    "status" "ChallanStatus" NOT NULL DEFAULT 'UNPAID',
    "paid_on" DATE,
    "bank_ref" VARCHAR(60),

    CONSTRAINT "challans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sibling_policies" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "second_percent" INTEGER NOT NULL,
    "third_plus_percent" INTEGER NOT NULL,

    CONSTRAINT "sibling_policies_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateTable
CREATE TABLE "scholarships" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "ScholarshipKind" NOT NULL,
    "percent" INTEGER,
    "amount" DECIMAL(12,2),
    "rule" JSONB,
    "student_id" TEXT,
    "valid_until" DATE,

    CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fines" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "reason" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "status" "FineStatus" NOT NULL DEFAULT 'UNPAID',

    CONSTRAINT "fines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_waivers" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "invoice_id" TEXT,
    "challan_id" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "requested_by" TEXT NOT NULL,
    "approver_id" TEXT,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "decided_at" TIMESTAMP(3),

    CONSTRAINT "fee_waivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_balances" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "advance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "arrears" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_balances_pkey" PRIMARY KEY ("tenant_id","student_id")
);

-- CreateTable
CREATE TABLE "payment_links" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "challan_id" TEXT,
    "invoice_id" TEXT,
    "gateway" "PaymentGateway" NOT NULL,
    "token" VARCHAR(60) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_days" INTEGER NOT NULL DEFAULT 7,
    "paid_at" TIMESTAMP(3),

    CONSTRAINT "payment_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_imports" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "file_name" VARCHAR(200) NOT NULL,
    "imported_by" TEXT NOT NULL,
    "imported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_import_rows" (
    "id" TEXT NOT NULL,
    "import_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "reference" VARCHAR(60) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "challan_id" TEXT,

    CONSTRAINT "bank_import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "day_closes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "cashier_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "totals" JSONB NOT NULL,
    "counted_cash" DECIMAL(12,2) NOT NULL,
    "variance" DECIMAL(12,2) NOT NULL,
    "note" VARCHAR(300),
    "closed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "day_closes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_accounts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "type" "AccountType" NOT NULL,
    "parent_code" VARCHAR(20),
    "is_bank" BOOLEAN NOT NULL DEFAULT false,
    "is_cash" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_centres" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "CostCentreKind" NOT NULL,

    CONSTRAINT "cost_centres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_years" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "closed_at" TIMESTAMP(3),
    "closed_by" TEXT,

    CONSTRAINT "financial_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entries" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "number" VARCHAR(40) NOT NULL,
    "kind" "VoucherKind" NOT NULL,
    "date" DATE NOT NULL,
    "narration" VARCHAR(300) NOT NULL,
    "source" "EntrySource" NOT NULL DEFAULT 'MANUAL',
    "source_id" TEXT,
    "posted_by" TEXT NOT NULL,
    "posted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversed_by_id" TEXT,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_lines" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "account_code" VARCHAR(20) NOT NULL,
    "debit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cost_centre_id" TEXT,
    "memo" VARCHAR(200),

    CONSTRAINT "journal_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendors" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(30),
    "email" VARCHAR(120),
    "ntn" VARCHAR(20),
    "payable_account" VARCHAR(20) NOT NULL,

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "vendor_id" TEXT NOT NULL,
    "number" VARCHAR(40) NOT NULL,
    "date" DATE NOT NULL,
    "due" DATE NOT NULL,
    "lines" JSONB NOT NULL,
    "total" DECIMAL(14,2) NOT NULL,
    "status" "BillStatus" NOT NULL DEFAULT 'OPEN',

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_payments" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "bill_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "entry_id" TEXT NOT NULL,

    CONSTRAINT "bill_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fixed_assets" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "tag" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "cost" DECIMAL(14,2) NOT NULL,
    "salvage" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "purchased_on" DATE NOT NULL,
    "method" "DepreciationMethod" NOT NULL,
    "life_months" INTEGER,
    "rate_percent" DECIMAL(5,2),
    "cost_centre_id" TEXT,
    "disposed_on" DATE,

    CONSTRAINT "fixed_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "year_id" TEXT NOT NULL,
    "account_code" VARCHAR(20) NOT NULL,
    "cost_centre_id" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_statement_lines" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "account_code" VARCHAR(20) NOT NULL,
    "date" DATE NOT NULL,
    "description" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "matched_line_id" TEXT,

    CONSTRAINT "bank_statement_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "book_titles" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "author" VARCHAR(160) NOT NULL,
    "isbn" VARCHAR(20),
    "category" VARCHAR(60) NOT NULL,
    "publisher" VARCHAR(120),
    "year" INTEGER,
    "shelf" VARCHAR(20) NOT NULL,
    "ebook_url" VARCHAR(255),

    CONSTRAINT "book_titles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "book_copies" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title_id" TEXT NOT NULL,
    "barcode" VARCHAR(30) NOT NULL,
    "status" "CopyStatus" NOT NULL DEFAULT 'AVAILABLE',
    "acquired_on" DATE NOT NULL,

    CONSTRAINT "book_copies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_members" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "person_id" TEXT NOT NULL,
    "kind" "MemberKind" NOT NULL,
    "card_no" VARCHAR(30) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "library_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "book_loans" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "copy_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "issued_on" DATE NOT NULL,
    "due_on" DATE NOT NULL,
    "returned_on" DATE,
    "renewals" INTEGER NOT NULL DEFAULT 0,
    "fine_paid" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "fine_waived" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "book_loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "book_reservations" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "placed_on" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ReservationStatus" NOT NULL DEFAULT 'WAITING',

    CONSTRAINT "book_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_profiles" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "blood_group" VARCHAR(5),
    "allergies" JSONB NOT NULL,
    "conditions" JSONB NOT NULL,
    "medicines" JSONB NOT NULL,
    "emergency" JSONB NOT NULL,

    CONSTRAINT "medical_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infirmary_visits" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "complaint" VARCHAR(200) NOT NULL,
    "treatment" VARCHAR(300) NOT NULL,
    "outcome" "VisitOutcome" NOT NULL,
    "parent_alerted" BOOLEAN NOT NULL DEFAULT false,
    "seen_by" TEXT NOT NULL,

    CONSTRAINT "infirmary_visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vaccinations" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "vaccine" VARCHAR(80) NOT NULL,
    "dose" INTEGER NOT NULL DEFAULT 1,
    "due_on" DATE NOT NULL,
    "given_on" DATE,

    CONSTRAINT "vaccinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_checkups" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "height_cm" DECIMAL(5,1) NOT NULL,
    "weight_kg" DECIMAL(5,1) NOT NULL,
    "vision" VARCHAR(20),
    "notes" VARCHAR(300),

    CONSTRAINT "health_checkups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "behaviour_entries" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "kind" "BehaviourKind" NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "points" INTEGER NOT NULL,
    "note" VARCHAR(500) NOT NULL,
    "action" VARCHAR(300),
    "parent_notified" BOOLEAN NOT NULL DEFAULT false,
    "recorded_by" TEXT NOT NULL,

    CONSTRAINT "behaviour_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counselling_sessions" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "student_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "counsellor_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "counselling_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "houses" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "colour" VARCHAR(20) NOT NULL,

    CONSTRAINT "houses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "house_members" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "house_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,

    CONSTRAINT "house_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_posts" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "department" VARCHAR(40) NOT NULL,
    "type" "JobType" NOT NULL,
    "closes_on" DATE NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'OPEN',

    CONSTRAINT "job_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicants" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "job_id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "stage" "ApplicantStage" NOT NULL DEFAULT 'APPLIED',
    "applied_on" DATE NOT NULL,

    CONSTRAINT "applicants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicant_notes" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "applicant_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "author_id" TEXT NOT NULL,
    "note" VARCHAR(1000) NOT NULL,
    "score" SMALLINT,

    CONSTRAINT "applicant_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_tasks" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "item" VARCHAR(80) NOT NULL,
    "done_at" TIMESTAMP(3),

    CONSTRAINT "onboarding_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appraisals" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "year" VARCHAR(9) NOT NULL,
    "ratings" JSONB NOT NULL,
    "comments" VARCHAR(2000) NOT NULL DEFAULT '',
    "status" "AppraisalStatus" NOT NULL DEFAULT 'DUE',
    "reviewer_id" TEXT,

    CONSTRAINT "appraisals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_documents" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "file_url" VARCHAR(500),
    "expires_on" DATE,

    CONSTRAINT "staff_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reporting_lines" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "user_id" TEXT NOT NULL,
    "manager_id" TEXT NOT NULL,

    CONSTRAINT "reporting_lines_pkey" PRIMARY KEY ("tenant_id","user_id")
);

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "users_tenant_id_idx" ON "users"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_email_key" ON "users"("tenant_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_phone_key" ON "users"("tenant_id", "phone");

-- CreateIndex
CREATE INDEX "roles_tenant_id_idx" ON "roles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_tenant_id_key_key" ON "roles"("tenant_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "role_permissions_tenant_id_idx" ON "role_permissions"("tenant_id");

-- CreateIndex
CREATE INDEX "user_permissions_tenant_id_idx" ON "user_permissions"("tenant_id");

-- CreateIndex
CREATE INDEX "user_switches_tenant_id_idx" ON "user_switches"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_tenant_id_idx" ON "sessions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_tokens_user_id_type_idx" ON "auth_tokens"("user_id", "type");

-- CreateIndex
CREATE INDEX "auth_tokens_tenant_id_idx" ON "auth_tokens"("tenant_id");

-- CreateIndex
CREATE INDEX "login_history_user_id_created_at_idx" ON "login_history"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "login_history_tenant_id_idx" ON "login_history"("tenant_id");

-- CreateIndex
CREATE INDEX "audit_log_module_created_at_idx" ON "audit_log"("module", "created_at");

-- CreateIndex
CREATE INDEX "audit_log_record_type_record_id_idx" ON "audit_log"("record_type", "record_id");

-- CreateIndex
CREATE INDEX "audit_log_tenant_id_idx" ON "audit_log"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "students_user_id_key" ON "students"("user_id");

-- CreateIndex
CREATE INDEX "students_status_idx" ON "students"("status");

-- CreateIndex
CREATE INDEX "students_tenant_id_idx" ON "students"("tenant_id");

-- CreateIndex
CREATE INDEX "students_campus_id_idx" ON "students"("campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenant_id_student_no_key" ON "students"("tenant_id", "student_no");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenant_id_id_number_key" ON "students"("tenant_id", "id_number");

-- CreateIndex
CREATE UNIQUE INDEX "guardians_user_id_key" ON "guardians"("user_id");

-- CreateIndex
CREATE INDEX "guardians_tenant_id_idx" ON "guardians"("tenant_id");

-- CreateIndex
CREATE INDEX "student_guardians_tenant_id_idx" ON "student_guardians"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_user_id_key" ON "staff"("user_id");

-- CreateIndex
CREATE INDEX "staff_tenant_id_idx" ON "staff"("tenant_id");

-- CreateIndex
CREATE INDEX "staff_campus_id_idx" ON "staff"("campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "trainers_user_id_key" ON "trainers"("user_id");

-- CreateIndex
CREATE INDEX "trainers_tenant_id_idx" ON "trainers"("tenant_id");

-- CreateIndex
CREATE INDEX "trainers_campus_id_idx" ON "trainers"("campus_id");

-- CreateIndex
CREATE INDEX "documents_student_id_idx" ON "documents"("student_id");

-- CreateIndex
CREATE INDEX "documents_tenant_id_idx" ON "documents"("tenant_id");

-- CreateIndex
CREATE INDEX "academies_tenant_id_idx" ON "academies"("tenant_id");

-- CreateIndex
CREATE INDEX "programmes_tenant_id_idx" ON "programmes"("tenant_id");

-- CreateIndex
CREATE INDEX "courses_programme_id_idx" ON "courses"("programme_id");

-- CreateIndex
CREATE INDEX "courses_tenant_id_idx" ON "courses"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "courses_tenant_id_code_key" ON "courses"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "intakes_tenant_id_idx" ON "intakes"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "intakes_tenant_id_name_key" ON "intakes"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "rooms_tenant_id_idx" ON "rooms"("tenant_id");

-- CreateIndex
CREATE INDEX "rooms_campus_id_idx" ON "rooms"("campus_id");

-- CreateIndex
CREATE INDEX "batches_course_id_idx" ON "batches"("course_id");

-- CreateIndex
CREATE INDEX "batches_intake_id_idx" ON "batches"("intake_id");

-- CreateIndex
CREATE INDEX "batches_tenant_id_idx" ON "batches"("tenant_id");

-- CreateIndex
CREATE INDEX "batches_campus_id_idx" ON "batches"("campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "batches_tenant_id_code_key" ON "batches"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "batch_trainers_tenant_id_idx" ON "batch_trainers"("tenant_id");

-- CreateIndex
CREATE INDEX "enrolments_tenant_id_idx" ON "enrolments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "enrolments_student_id_batch_id_key" ON "enrolments"("student_id", "batch_id");

-- CreateIndex
CREATE INDEX "timetable_slots_weekday_start_time_idx" ON "timetable_slots"("weekday", "start_time");

-- CreateIndex
CREATE INDEX "timetable_slots_room_id_weekday_idx" ON "timetable_slots"("room_id", "weekday");

-- CreateIndex
CREATE INDEX "timetable_slots_tenant_id_idx" ON "timetable_slots"("tenant_id");

-- CreateIndex
CREATE INDEX "class_sessions_batch_id_starts_at_idx" ON "class_sessions"("batch_id", "starts_at");

-- CreateIndex
CREATE INDEX "class_sessions_trainer_id_starts_at_idx" ON "class_sessions"("trainer_id", "starts_at");

-- CreateIndex
CREATE INDEX "class_sessions_tenant_id_idx" ON "class_sessions"("tenant_id");

-- CreateIndex
CREATE INDEX "attendance_student_id_idx" ON "attendance"("student_id");

-- CreateIndex
CREATE INDEX "attendance_tenant_id_idx" ON "attendance"("tenant_id");

-- CreateIndex
CREATE INDEX "events_starts_at_idx" ON "events"("starts_at");

-- CreateIndex
CREATE INDEX "events_tenant_id_idx" ON "events"("tenant_id");

-- CreateIndex
CREATE INDEX "holidays_tenant_id_idx" ON "holidays"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_tenant_id_date_key" ON "holidays"("tenant_id", "date");

-- CreateIndex
CREATE INDEX "lessons_course_id_module_position_idx" ON "lessons"("course_id", "module", "position");

-- CreateIndex
CREATE INDEX "lessons_tenant_id_idx" ON "lessons"("tenant_id");

-- CreateIndex
CREATE INDEX "lesson_progress_tenant_id_idx" ON "lesson_progress"("tenant_id");

-- CreateIndex
CREATE INDEX "materials_course_id_idx" ON "materials"("course_id");

-- CreateIndex
CREATE INDEX "materials_tenant_id_idx" ON "materials"("tenant_id");

-- CreateIndex
CREATE INDEX "assignments_batch_id_due_at_idx" ON "assignments"("batch_id", "due_at");

-- CreateIndex
CREATE INDEX "assignments_tenant_id_idx" ON "assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "submissions_tenant_id_idx" ON "submissions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "submissions_assignment_id_student_id_key" ON "submissions"("assignment_id", "student_id");

-- CreateIndex
CREATE INDEX "question_bank_course_id_unit_idx" ON "question_bank"("course_id", "unit");

-- CreateIndex
CREATE INDEX "question_bank_tenant_id_idx" ON "question_bank"("tenant_id");

-- CreateIndex
CREATE INDEX "quizzes_batch_id_opens_at_idx" ON "quizzes"("batch_id", "opens_at");

-- CreateIndex
CREATE INDEX "quizzes_tenant_id_idx" ON "quizzes"("tenant_id");

-- CreateIndex
CREATE INDEX "quiz_questions_tenant_id_idx" ON "quiz_questions"("tenant_id");

-- CreateIndex
CREATE INDEX "quiz_attempts_tenant_id_idx" ON "quiz_attempts"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempts_quiz_id_student_id_attempt_no_key" ON "quiz_attempts"("quiz_id", "student_id", "attempt_no");

-- CreateIndex
CREATE INDEX "quiz_answers_tenant_id_idx" ON "quiz_answers"("tenant_id");

-- CreateIndex
CREATE INDEX "unit_mark_sheets_tenant_id_idx" ON "unit_mark_sheets"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "unit_mark_sheets_batch_id_unit_key" ON "unit_mark_sheets"("batch_id", "unit");

-- CreateIndex
CREATE INDEX "unit_marks_tenant_id_idx" ON "unit_marks"("tenant_id");

-- CreateIndex
CREATE INDEX "announcements_status_send_at_idx" ON "announcements"("status", "send_at");

-- CreateIndex
CREATE INDEX "announcements_tenant_id_idx" ON "announcements"("tenant_id");

-- CreateIndex
CREATE INDEX "announcement_reads_tenant_id_idx" ON "announcement_reads"("tenant_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "notifications_tenant_id_idx" ON "notifications"("tenant_id");

-- CreateIndex
CREATE INDEX "notification_rules_tenant_id_idx" ON "notification_rules"("tenant_id");

-- CreateIndex
CREATE INDEX "message_templates_tenant_id_idx" ON "message_templates"("tenant_id");

-- CreateIndex
CREATE INDEX "message_threads_tenant_id_idx" ON "message_threads"("tenant_id");

-- CreateIndex
CREATE INDEX "thread_participants_tenant_id_idx" ON "thread_participants"("tenant_id");

-- CreateIndex
CREATE INDEX "messages_thread_id_sent_at_idx" ON "messages"("thread_id", "sent_at");

-- CreateIndex
CREATE INDEX "messages_tenant_id_idx" ON "messages"("tenant_id");

-- CreateIndex
CREATE INDEX "tickets_status_priority_idx" ON "tickets"("status", "priority");

-- CreateIndex
CREATE INDEX "tickets_tenant_id_idx" ON "tickets"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_tenant_id_number_key" ON "tickets"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "ticket_replies_tenant_id_idx" ON "ticket_replies"("tenant_id");

-- CreateIndex
CREATE INDEX "event_rsvps_tenant_id_idx" ON "event_rsvps"("tenant_id");

-- CreateIndex
CREATE INDEX "fee_plans_course_id_idx" ON "fee_plans"("course_id");

-- CreateIndex
CREATE INDEX "fee_plans_tenant_id_idx" ON "fee_plans"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_enrolment_id_key" ON "invoices"("enrolment_id");

-- CreateIndex
CREATE INDEX "invoices_student_id_idx" ON "invoices"("student_id");

-- CreateIndex
CREATE INDEX "invoices_status_idx" ON "invoices"("status");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_idx" ON "invoices"("tenant_id");

-- CreateIndex
CREATE INDEX "invoices_campus_id_idx" ON "invoices"("campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_number_key" ON "invoices"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "instalments_due_on_status_idx" ON "instalments"("due_on", "status");

-- CreateIndex
CREATE INDEX "instalments_tenant_id_idx" ON "instalments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "instalments_invoice_id_seq_key" ON "instalments"("invoice_id", "seq");

-- CreateIndex
CREATE INDEX "payments_paid_on_idx" ON "payments"("paid_on");

-- CreateIndex
CREATE INDEX "payments_tenant_id_idx" ON "payments"("tenant_id");

-- CreateIndex
CREATE INDEX "payments_campus_id_idx" ON "payments"("campus_id");

-- CreateIndex
CREATE INDEX "payment_allocations_tenant_id_idx" ON "payment_allocations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_payment_id_key" ON "receipts"("payment_id");

-- CreateIndex
CREATE INDEX "receipts_tenant_id_idx" ON "receipts"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_tenant_id_number_key" ON "receipts"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "discounts_status_idx" ON "discounts"("status");

-- CreateIndex
CREATE INDEX "discounts_tenant_id_idx" ON "discounts"("tenant_id");

-- CreateIndex
CREATE INDEX "refunds_status_idx" ON "refunds"("status");

-- CreateIndex
CREATE INDEX "refunds_tenant_id_idx" ON "refunds"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_tenant_id_number_key" ON "refunds"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "expenses_spent_on_idx" ON "expenses"("spent_on");

-- CreateIndex
CREATE INDEX "expenses_category_idx" ON "expenses"("category");

-- CreateIndex
CREATE INDEX "expenses_tenant_id_idx" ON "expenses"("tenant_id");

-- CreateIndex
CREATE INDEX "expenses_campus_id_idx" ON "expenses"("campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_tenant_id_number_key" ON "expenses"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "grade_rules_tenant_id_idx" ON "grade_rules"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "grade_rules_programme_id_grade_key" ON "grade_rules"("programme_id", "grade");

-- CreateIndex
CREATE INDEX "exams_date_idx" ON "exams"("date");

-- CreateIndex
CREATE INDEX "exams_batch_id_idx" ON "exams"("batch_id");

-- CreateIndex
CREATE INDEX "exams_tenant_id_idx" ON "exams"("tenant_id");

-- CreateIndex
CREATE INDEX "exams_campus_id_idx" ON "exams"("campus_id");

-- CreateIndex
CREATE INDEX "exam_invigilators_tenant_id_idx" ON "exam_invigilators"("tenant_id");

-- CreateIndex
CREATE INDEX "exam_marks_tenant_id_idx" ON "exam_marks"("tenant_id");

-- CreateIndex
CREATE INDEX "result_sheets_tenant_id_idx" ON "result_sheets"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "result_sheets_batch_id_unit_key" ON "result_sheets"("batch_id", "unit");

-- CreateIndex
CREATE INDEX "results_student_id_idx" ON "results"("student_id");

-- CreateIndex
CREATE INDEX "results_tenant_id_idx" ON "results"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "results_sheet_id_student_id_key" ON "results"("sheet_id", "student_id");

-- CreateIndex
CREATE INDEX "external_exams_body_status_idx" ON "external_exams"("body", "status");

-- CreateIndex
CREATE INDEX "external_exams_tenant_id_idx" ON "external_exams"("tenant_id");

-- CreateIndex
CREATE INDEX "certificate_templates_tenant_id_idx" ON "certificate_templates"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_replaces_id_key" ON "certificates"("replaces_id");

-- CreateIndex
CREATE INDEX "certificates_student_id_idx" ON "certificates"("student_id");

-- CreateIndex
CREATE INDEX "certificates_status_idx" ON "certificates"("status");

-- CreateIndex
CREATE INDEX "certificates_tenant_id_idx" ON "certificates"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_tenant_id_number_key" ON "certificates"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "staff_attendance_date_idx" ON "staff_attendance"("date");

-- CreateIndex
CREATE INDEX "staff_attendance_tenant_id_idx" ON "staff_attendance"("tenant_id");

-- CreateIndex
CREATE INDEX "staff_attendance_campus_id_idx" ON "staff_attendance"("campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_user_id_date_key" ON "staff_attendance"("user_id", "date");

-- CreateIndex
CREATE INDEX "leave_requests_status_idx" ON "leave_requests"("status");

-- CreateIndex
CREATE INDEX "leave_requests_user_id_from_date_idx" ON "leave_requests"("user_id", "from_date");

-- CreateIndex
CREATE INDEX "leave_requests_tenant_id_idx" ON "leave_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "contracts_user_id_idx" ON "contracts"("user_id");

-- CreateIndex
CREATE INDEX "contracts_end_date_idx" ON "contracts"("end_date");

-- CreateIndex
CREATE INDEX "contracts_tenant_id_idx" ON "contracts"("tenant_id");

-- CreateIndex
CREATE INDEX "payroll_runs_tenant_id_idx" ON "payroll_runs"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_runs_tenant_id_month_key" ON "payroll_runs"("tenant_id", "month");

-- CreateIndex
CREATE INDEX "payslips_tenant_id_idx" ON "payslips"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "payslips_run_id_user_id_key" ON "payslips"("run_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "payslips_tenant_id_number_key" ON "payslips"("tenant_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "campuses_tenant_id_code_key" ON "campuses"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "subscriptions_tenant_id_idx" ON "subscriptions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_fields_tenant_id_entity_key_key" ON "custom_fields"("tenant_id", "entity", "key");

-- CreateIndex
CREATE INDEX "custom_field_values_tenant_id_record_id_idx" ON "custom_field_values"("tenant_id", "record_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_field_values_field_id_record_id_key" ON "custom_field_values"("field_id", "record_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_roles_tenant_id_key_key" ON "custom_roles"("tenant_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "academic_levels_tenant_id_key_key" ON "academic_levels"("tenant_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_integrations_tenant_id_provider_key" ON "tenant_integrations"("tenant_id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "academic_sessions_tenant_id_name_key" ON "academic_sessions"("tenant_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "school_classes_tenant_id_level_campus_id_key" ON "school_classes"("tenant_id", "level", "campus_id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_class_id_name_key" ON "sections"("class_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_tenant_id_code_key" ON "subjects"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "subject_allocations_section_id_subject_id_key" ON "subject_allocations"("section_id", "subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_sections_student_id_session_id_key" ON "student_sections"("student_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_sections_section_id_session_id_roll_no_key" ON "student_sections"("section_id", "session_id", "roll_no");

-- CreateIndex
CREATE INDEX "daily_attendance_tenant_id_section_id_date_idx" ON "daily_attendance"("tenant_id", "section_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "daily_attendance_student_id_date_key" ON "daily_attendance"("student_id", "date");

-- CreateIndex
CREATE INDEX "homework_tenant_id_section_id_due_on_idx" ON "homework"("tenant_id", "section_id", "due_on");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submissions_homework_id_student_id_key" ON "homework_submissions"("homework_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "term_marks_term_id_student_id_subject_id_key" ON "term_marks"("term_id", "student_id", "subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "report_cards_term_id_student_id_key" ON "report_cards"("term_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "promotions_session_id_student_id_key" ON "promotions"("session_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "circular_acks_circular_id_guardian_id_key" ON "circular_acks"("circular_id", "guardian_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_versions_course_id_number_key" ON "course_versions"("course_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_packages_lesson_id_key" ON "lesson_packages"("lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_rules_lesson_id_key" ON "lesson_rules"("lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_views_student_id_lesson_id_key" ON "lesson_views"("student_id", "lesson_id");

-- CreateIndex
CREATE INDEX "learner_notes_student_id_lesson_id_idx" ON "learner_notes"("student_id", "lesson_id");

-- CreateIndex
CREATE INDEX "lesson_questions_lesson_id_idx" ON "lesson_questions"("lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_settings_quiz_id_key" ON "quiz_settings"("quiz_id");

-- CreateIndex
CREATE INDEX "attempt_events_attempt_id_idx" ON "attempt_events"("attempt_id");

-- CreateIndex
CREATE UNIQUE INDEX "rubric_scores_submission_id_rubric_id_key" ON "rubric_scores"("submission_id", "rubric_id");

-- CreateIndex
CREATE UNIQUE INDEX "grade_entries_item_id_student_id_key" ON "grade_entries"("item_id", "student_id");

-- CreateIndex
CREATE INDEX "threads_forum_id_created_at_idx" ON "threads"("forum_id", "created_at");

-- CreateIndex
CREATE INDEX "point_events_tenant_id_student_id_at_idx" ON "point_events"("tenant_id", "student_id", "at");

-- CreateIndex
CREATE UNIQUE INDEX "live_sessions_session_id_key" ON "live_sessions"("session_id");

-- CreateIndex
CREATE INDEX "join_logs_live_session_id_idx" ON "join_logs"("live_session_id");

-- CreateIndex
CREATE INDEX "recordings_tenant_id_course_id_idx" ON "recordings"("tenant_id", "course_id");

-- CreateIndex
CREATE INDEX "syllabus_topics_course_id_unit_idx" ON "syllabus_topics"("course_id", "unit");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_plans_batch_id_week_start_key" ON "lesson_plans"("batch_id", "week_start");

-- CreateIndex
CREATE UNIQUE INDEX "store_listings_tenant_id_slug_key" ON "store_listings"("tenant_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "store_coupons_tenant_id_code_key" ON "store_coupons"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "store_orders_tenant_id_created_at_idx" ON "store_orders"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "leads_tenant_id_stage_idx" ON "leads"("tenant_id", "stage");

-- CreateIndex
CREATE INDEX "leads_tenant_id_counsellor_id_idx" ON "leads"("tenant_id", "counsellor_id");

-- CreateIndex
CREATE INDEX "lead_activities_lead_id_at_idx" ON "lead_activities"("lead_id", "at");

-- CreateIndex
CREATE INDEX "follow_ups_lead_id_due_on_idx" ON "follow_ups"("lead_id", "due_on");

-- CreateIndex
CREATE INDEX "applications_tenant_id_status_idx" ON "applications"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "applications_tenant_id_number_key" ON "applications"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "entrance_tests_tenant_id_idx" ON "entrance_tests"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "offers_application_id_key" ON "offers"("application_id");

-- CreateIndex
CREATE INDEX "visitors_tenant_id_in_at_idx" ON "visitors"("tenant_id", "in_at");

-- CreateIndex
CREATE INDEX "call_logs_tenant_id_at_idx" ON "call_logs"("tenant_id", "at");

-- CreateIndex
CREATE UNIQUE INDEX "postal_items_tenant_id_ref_key" ON "postal_items"("tenant_id", "ref");

-- CreateIndex
CREATE INDEX "gate_passes_tenant_id_date_idx" ON "gate_passes"("tenant_id", "date");

-- CreateIndex
CREATE INDEX "complaints_tenant_id_status_idx" ON "complaints"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "lost_found_items_tenant_id_date_idx" ON "lost_found_items"("tenant_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "fee_heads_tenant_id_name_key" ON "fee_heads"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "fee_structures_tenant_id_class_id_idx" ON "fee_structures"("tenant_id", "class_id");

-- CreateIndex
CREATE INDEX "challans_tenant_id_status_due_on_idx" ON "challans"("tenant_id", "status", "due_on");

-- CreateIndex
CREATE UNIQUE INDEX "challans_tenant_id_number_key" ON "challans"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "scholarships_tenant_id_idx" ON "scholarships"("tenant_id");

-- CreateIndex
CREATE INDEX "fines_tenant_id_student_id_idx" ON "fines"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "fee_waivers_tenant_id_status_idx" ON "fee_waivers"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_links_token_key" ON "payment_links"("token");

-- CreateIndex
CREATE INDEX "bank_imports_tenant_id_imported_at_idx" ON "bank_imports"("tenant_id", "imported_at");

-- CreateIndex
CREATE UNIQUE INDEX "day_closes_tenant_id_cashier_id_date_key" ON "day_closes"("tenant_id", "cashier_id", "date");

-- CreateIndex
CREATE INDEX "ledger_accounts_tenant_id_type_idx" ON "ledger_accounts"("tenant_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_tenant_id_code_key" ON "ledger_accounts"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "cost_centres_tenant_id_code_key" ON "cost_centres"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "financial_years_tenant_id_name_key" ON "financial_years"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "journal_entries_tenant_id_date_idx" ON "journal_entries"("tenant_id", "date");

-- CreateIndex
CREATE INDEX "journal_entries_tenant_id_source_source_id_idx" ON "journal_entries"("tenant_id", "source", "source_id");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_tenant_id_number_key" ON "journal_entries"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "journal_lines_account_code_idx" ON "journal_lines"("account_code");

-- CreateIndex
CREATE INDEX "vendors_tenant_id_name_idx" ON "vendors"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "bills_tenant_id_status_due_idx" ON "bills"("tenant_id", "status", "due");

-- CreateIndex
CREATE UNIQUE INDEX "bills_tenant_id_vendor_id_number_key" ON "bills"("tenant_id", "vendor_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "fixed_assets_tenant_id_tag_key" ON "fixed_assets"("tenant_id", "tag");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_year_id_account_code_cost_centre_id_key" ON "budgets"("year_id", "account_code", "cost_centre_id");

-- CreateIndex
CREATE INDEX "bank_statement_lines_tenant_id_account_code_date_idx" ON "bank_statement_lines"("tenant_id", "account_code", "date");

-- CreateIndex
CREATE INDEX "book_titles_tenant_id_category_idx" ON "book_titles"("tenant_id", "category");

-- CreateIndex
CREATE INDEX "book_titles_tenant_id_isbn_idx" ON "book_titles"("tenant_id", "isbn");

-- CreateIndex
CREATE UNIQUE INDEX "book_copies_tenant_id_barcode_key" ON "book_copies"("tenant_id", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "library_members_tenant_id_card_no_key" ON "library_members"("tenant_id", "card_no");

-- CreateIndex
CREATE UNIQUE INDEX "library_members_tenant_id_person_id_key" ON "library_members"("tenant_id", "person_id");

-- CreateIndex
CREATE INDEX "book_loans_tenant_id_member_id_returned_on_idx" ON "book_loans"("tenant_id", "member_id", "returned_on");

-- CreateIndex
CREATE INDEX "book_loans_tenant_id_due_on_idx" ON "book_loans"("tenant_id", "due_on");

-- CreateIndex
CREATE INDEX "book_reservations_tenant_id_title_id_status_idx" ON "book_reservations"("tenant_id", "title_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "medical_profiles_tenant_id_student_id_key" ON "medical_profiles"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "infirmary_visits_tenant_id_student_id_at_idx" ON "infirmary_visits"("tenant_id", "student_id", "at");

-- CreateIndex
CREATE INDEX "vaccinations_tenant_id_student_id_idx" ON "vaccinations"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "vaccinations_tenant_id_due_on_idx" ON "vaccinations"("tenant_id", "due_on");

-- CreateIndex
CREATE INDEX "health_checkups_tenant_id_student_id_date_idx" ON "health_checkups"("tenant_id", "student_id", "date");

-- CreateIndex
CREATE INDEX "behaviour_entries_tenant_id_student_id_date_idx" ON "behaviour_entries"("tenant_id", "student_id", "date");

-- CreateIndex
CREATE INDEX "counselling_sessions_tenant_id_student_id_idx" ON "counselling_sessions"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "counselling_sessions_tenant_id_counsellor_id_idx" ON "counselling_sessions"("tenant_id", "counsellor_id");

-- CreateIndex
CREATE UNIQUE INDEX "houses_tenant_id_name_key" ON "houses"("tenant_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "house_members_tenant_id_student_id_key" ON "house_members"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "job_posts_tenant_id_status_idx" ON "job_posts"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "applicants_tenant_id_job_id_stage_idx" ON "applicants"("tenant_id", "job_id", "stage");

-- CreateIndex
CREATE INDEX "applicant_notes_tenant_id_applicant_id_idx" ON "applicant_notes"("tenant_id", "applicant_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_tasks_tenant_id_user_id_item_key" ON "onboarding_tasks"("tenant_id", "user_id", "item");

-- CreateIndex
CREATE UNIQUE INDEX "appraisals_tenant_id_user_id_year_key" ON "appraisals"("tenant_id", "user_id", "year");

-- CreateIndex
CREATE INDEX "staff_documents_tenant_id_expires_on_idx" ON "staff_documents"("tenant_id", "expires_on");

-- CreateIndex
CREATE UNIQUE INDEX "staff_documents_tenant_id_user_id_kind_key" ON "staff_documents"("tenant_id", "user_id", "kind");

-- CreateIndex
CREATE INDEX "reporting_lines_tenant_id_manager_id_idx" ON "reporting_lines"("tenant_id", "manager_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_switches" ADD CONSTRAINT "user_switches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_history" ADD CONSTRAINT "login_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardians" ADD CONSTRAINT "guardians_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "guardians"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainers" ADD CONSTRAINT "trainers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_intake_id_fkey" FOREIGN KEY ("intake_id") REFERENCES "intakes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_trainers" ADD CONSTRAINT "batch_trainers_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_trainers" ADD CONSTRAINT "batch_trainers_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrolments" ADD CONSTRAINT "enrolments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrolments" ADD CONSTRAINT "enrolments_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "timetable_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "trainers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "class_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_bank" ADD CONSTRAINT "question_bank_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "question_bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_answers" ADD CONSTRAINT "quiz_answers_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "quiz_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_answers" ADD CONSTRAINT "quiz_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "question_bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_mark_sheets" ADD CONSTRAINT "unit_mark_sheets_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_marks" ADD CONSTRAINT "unit_marks_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "unit_mark_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_marks" ADD CONSTRAINT "unit_marks_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_reads" ADD CONSTRAINT "announcement_reads_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_reads" ADD CONSTRAINT "announcement_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_rules" ADD CONSTRAINT "notification_rules_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "message_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thread_participants" ADD CONSTRAINT "thread_participants_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "message_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thread_participants" ADD CONSTRAINT "thread_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "message_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_raised_by_id_fkey" FOREIGN KEY ("raised_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_replies" ADD CONSTRAINT "ticket_replies_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_replies" ADD CONSTRAINT "ticket_replies_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plans" ADD CONSTRAINT "fee_plans_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_enrolment_id_fkey" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_fee_plan_id_fkey" FOREIGN KEY ("fee_plan_id") REFERENCES "fee_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instalments" ADD CONSTRAINT "instalments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_instalment_id_fkey" FOREIGN KEY ("instalment_id") REFERENCES "instalments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_rules" ADD CONSTRAINT "grade_rules_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_invigilators" ADD CONSTRAINT "exam_invigilators_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_invigilators" ADD CONSTRAINT "exam_invigilators_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_entered_by_id_fkey" FOREIGN KEY ("entered_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_sheets" ADD CONSTRAINT "result_sheets_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_sheets" ADD CONSTRAINT "result_sheets_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_sheets" ADD CONSTRAINT "result_sheets_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "results" ADD CONSTRAINT "results_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "result_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "results" ADD CONSTRAINT "results_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "external_exams" ADD CONSTRAINT "external_exams_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "certificate_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_replaces_id_fkey" FOREIGN KEY ("replaces_id") REFERENCES "certificates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_edited_by_id_fkey" FOREIGN KEY ("edited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_cover_user_id_fkey" FOREIGN KEY ("cover_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campuses" ADD CONSTRAINT "campuses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_campuses" ADD CONSTRAINT "user_campuses_campus_id_fkey" FOREIGN KEY ("campus_id") REFERENCES "campuses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_modules" ADD CONSTRAINT "plan_modules_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_modules" ADD CONSTRAINT "tenant_modules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_values" ADD CONSTRAINT "custom_field_values_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "custom_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terms" ADD CONSTRAINT "terms_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "academic_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "school_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_allocations" ADD CONSTRAINT "subject_allocations_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "homework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "circular_acks" ADD CONSTRAINT "circular_acks_circular_id_fkey" FOREIGN KEY ("circular_id") REFERENCES "circulars"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_pool_items" ADD CONSTRAINT "question_pool_items_pool_id_fkey" FOREIGN KEY ("pool_id") REFERENCES "question_pools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rubric_scores" ADD CONSTRAINT "rubric_scores_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "rubrics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_items" ADD CONSTRAINT "grade_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "gradebook_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_entries" ADD CONSTRAINT "grade_entries_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "grade_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "threads" ADD CONSTRAINT "threads_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "forums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "path_courses" ADD CONSTRAINT "path_courses_path_id_fkey" FOREIGN KEY ("path_id") REFERENCES "learning_paths"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "path_enrolments" ADD CONSTRAINT "path_enrolments_path_id_fkey" FOREIGN KEY ("path_id") REFERENCES "learning_paths"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_awards" ADD CONSTRAINT "badge_awards_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "join_logs" ADD CONSTRAINT "join_logs_live_session_id_fkey" FOREIGN KEY ("live_session_id") REFERENCES "live_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "media_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_usages" ADD CONSTRAINT "media_usages_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "media_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_plan_topics" ADD CONSTRAINT "lesson_plan_topics_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "lesson_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_questions" ADD CONSTRAINT "survey_questions_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_responses" ADD CONSTRAINT "survey_responses_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_answers" ADD CONSTRAINT "survey_answers_response_id_fkey" FOREIGN KEY ("response_id") REFERENCES "survey_responses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_order_lines" ADD CONSTRAINT "store_order_lines_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "store_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_documents" ADD CONSTRAINT "application_documents_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_slots" ADD CONSTRAINT "test_slots_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "entrance_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "test_slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_structure_lines" ADD CONSTRAINT "fee_structure_lines_structure_id_fkey" FOREIGN KEY ("structure_id") REFERENCES "fee_structures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_links" ADD CONSTRAINT "payment_links_challan_id_fkey" FOREIGN KEY ("challan_id") REFERENCES "challans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_import_rows" ADD CONSTRAINT "bank_import_rows_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "bank_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_payments" ADD CONSTRAINT "bill_payments_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "financial_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_copies" ADD CONSTRAINT "book_copies_title_id_fkey" FOREIGN KEY ("title_id") REFERENCES "book_titles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_loans" ADD CONSTRAINT "book_loans_copy_id_fkey" FOREIGN KEY ("copy_id") REFERENCES "book_copies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_loans" ADD CONSTRAINT "book_loans_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "library_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_reservations" ADD CONSTRAINT "book_reservations_title_id_fkey" FOREIGN KEY ("title_id") REFERENCES "book_titles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_reservations" ADD CONSTRAINT "book_reservations_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "library_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "house_members" ADD CONSTRAINT "house_members_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicants" ADD CONSTRAINT "applicants_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicant_notes" ADD CONSTRAINT "applicant_notes_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "applicants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
