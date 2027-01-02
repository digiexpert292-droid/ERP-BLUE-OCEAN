-- Resits: each attempt has its own exam and result sheet.
ALTER TABLE "exams" ADD COLUMN "attempt" SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE "result_sheets" ADD COLUMN "attempt" SMALLINT NOT NULL DEFAULT 1;
DROP INDEX "result_sheets_batch_id_unit_key";
CREATE UNIQUE INDEX "result_sheets_batch_id_unit_attempt_key" ON "result_sheets"("batch_id", "unit", "attempt");

-- Results remember whether their grade was a pass.
ALTER TABLE "results" ADD COLUMN "passing" BOOLEAN;
UPDATE "results" r
SET "passing" = COALESCE(
  (SELECT g."passing" FROM "grade_rules" g
    WHERE g."tenant_id" = r."tenant_id" AND g."programme_id" IS NULL AND g."grade" = r."grade" LIMIT 1),
  r."grade" IN ('Distinction', 'Merit', 'Pass')
);
ALTER TABLE "results" ALTER COLUMN "passing" SET NOT NULL;

-- Certificates keep the design they were printed with.
ALTER TABLE "certificates" ADD COLUMN "design" JSONB;
UPDATE "certificates" c
SET "design" = jsonb_build_object(
  'name', t."name", 'heading', t."heading", 'body', t."body", 'accent', t."accent",
  'signatories', t."signatories", 'showQr', t."show_qr"
)
FROM "certificate_templates" t
WHERE t."id" = c."template_id";

-- One valid certificate per student, course and template.
UPDATE "certificates" c
SET "valid_key" = c."template_id" || ':' || c."student_id" || ':' || b."course_id"
FROM "batches" b
WHERE b."id" = c."batch_id" AND c."valid_key" IS NOT NULL;

-- Events can be called off without losing the answers.
ALTER TABLE "events" ADD COLUMN "cancelled_at" TIMESTAMP(3),
ADD COLUMN "cancel_reason" VARCHAR(255);

-- The daily reminders run once a day for each institute.
ALTER TABLE "tenants" ADD COLUMN "reminders_on" DATE;
