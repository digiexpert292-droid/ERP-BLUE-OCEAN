-- The quizzes that finish a "Quiz passed" lesson.
ALTER TABLE "lesson_rules" ADD COLUMN "quiz_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Feedback can be saved before the mark.
ALTER TABLE "unit_marks" ALTER COLUMN "score" DROP NOT NULL;

-- A gradebook item is hidden, not deleted, while its source is not counted
-- and someone changed a mark on it by hand.
ALTER TABLE "grade_items" ADD COLUMN "hidden" BOOLEAN NOT NULL DEFAULT false;

-- Marks before the late penalty, so a changed due date can work them out again.
ALTER TABLE "submissions" ADD COLUMN "given_marks" SMALLINT;
UPDATE "submissions" s
SET "given_marks" = CASE
  WHEN NOT s."is_late" OR a."late_penalty_percent" = 0 THEN s."marks"
  WHEN a."late_penalty_percent" >= 100 THEN NULL
  ELSE LEAST(a."max_marks", ROUND(s."marks" / (1 - a."late_penalty_percent" / 100.0)))
END
FROM "assignments" a
WHERE a."id" = s."assignment_id" AND s."marks" IS NOT NULL;
