-- Who has answered a survey, kept apart from the answers (B4c Call 8).

-- CreateTable
CREATE TABLE "survey_completions" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "survey_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survey_completions_pkey" PRIMARY KEY ("survey_id","user_id")
);

-- CreateIndex
CREATE INDEX "survey_completions_tenant_id_idx" ON "survey_completions"("tenant_id");

-- AddForeignKey
ALTER TABLE "survey_completions" ADD CONSTRAINT "survey_completions_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;
