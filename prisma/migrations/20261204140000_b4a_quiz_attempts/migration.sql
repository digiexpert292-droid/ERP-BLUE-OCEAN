-- Quiz attempts on the database: each attempt keeps the questions it drew,
-- in the order shown, and the server deadline; answers keep the whole
-- response and the time spent. Scores take halves and quarters (partly right
-- matching answers, negative marking).

-- AlterTable
ALTER TABLE "quiz_answers" DROP COLUMN "option_index",
DROP COLUMN "text",
ADD COLUMN     "marked_by_id" TEXT,
ADD COLUMN     "response" JSONB,
ADD COLUMN     "seconds" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "marks" SET DATA TYPE DECIMAL(5,2);

-- AlterTable
ALTER TABLE "quiz_attempts" ADD COLUMN     "deadline_at" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "question_ids" TEXT[],
ALTER COLUMN "score" SET DATA TYPE DECIMAL(6,2);
