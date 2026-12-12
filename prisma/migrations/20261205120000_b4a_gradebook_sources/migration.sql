-- Gradebook items follow their source: unit marks become a source, each batch
-- has one default category per source, and a source has at most one item.

-- AlterEnum
ALTER TYPE "GradeSource" ADD VALUE 'UNIT_MARKS';

-- AlterTable
ALTER TABLE "gradebook_categories" ADD COLUMN     "source" "GradeSource";

-- CreateIndex
CREATE INDEX "grade_items_category_id_idx" ON "grade_items"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "grade_items_source_kind_source_id_key" ON "grade_items"("source_kind", "source_id");

-- CreateIndex
CREATE INDEX "gradebook_categories_batch_id_idx" ON "gradebook_categories"("batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "gradebook_categories_batch_id_source_key" ON "gradebook_categories"("batch_id", "source");

