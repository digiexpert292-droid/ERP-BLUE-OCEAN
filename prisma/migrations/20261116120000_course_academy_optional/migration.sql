-- DropForeignKey
ALTER TABLE "courses" DROP CONSTRAINT "courses_academy_id_fkey";

-- AlterTable
ALTER TABLE "courses" ALTER COLUMN "academy_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
