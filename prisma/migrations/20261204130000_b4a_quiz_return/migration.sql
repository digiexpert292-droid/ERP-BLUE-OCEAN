-- Quizzes: when a quiz was made (approvals queue order) and why a coordinator
-- returned it to its trainer.
ALTER TABLE "quizzes" ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "return_note" TEXT;
