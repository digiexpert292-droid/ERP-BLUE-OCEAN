-- One Valid certificate per student per template: the key is set while the
-- certificate is Valid and cleared when it is cancelled or replaced.

-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "valid_key" VARCHAR(80);

-- CreateIndex
CREATE UNIQUE INDEX "certificates_valid_key_key" ON "certificates"("valid_key");
