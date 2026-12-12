-- B4a: files are stored by key (src/server/storage), not by public URL.
ALTER TABLE "lessons" RENAME COLUMN "file_url" TO "file_key";
ALTER TABLE "materials" RENAME COLUMN "file_url" TO "file_key";
ALTER TABLE "submissions" RENAME COLUMN "file_url" TO "file_key";

-- Assignments: optional marking rubric and the late-work rule.
ALTER TABLE "assignments" ADD COLUMN "rubric_id" TEXT,
ADD COLUMN "allow_late" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "late_penalty_percent" SMALLINT NOT NULL DEFAULT 0;

ALTER TABLE "assignments" ADD CONSTRAINT "assignments_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "rubrics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Quiz attempts: tab switches recorded when lockdown is on.
ALTER TABLE "quiz_attempts" ADD COLUMN "tab_switches" SMALLINT NOT NULL DEFAULT 0;
