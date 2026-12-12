-- A question still used by a quiz or an attempt is archived, not deleted.
ALTER TABLE "question_bank" ADD COLUMN "archived_at" TIMESTAMP(3);
