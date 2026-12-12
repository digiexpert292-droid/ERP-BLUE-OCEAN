-- AlterTable
ALTER TABLE "challans" ADD COLUMN     "instalment_id" TEXT,
ADD COLUMN     "invoice_id" TEXT;

-- CreateIndex
CREATE INDEX "challans_instalment_id_idx" ON "challans"("instalment_id");

-- AddForeignKey
ALTER TABLE "challans" ADD CONSTRAINT "challans_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challans" ADD CONSTRAINT "challans_instalment_id_fkey" FOREIGN KEY ("instalment_id") REFERENCES "instalments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
