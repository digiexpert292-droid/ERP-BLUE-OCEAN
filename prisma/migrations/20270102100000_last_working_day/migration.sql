-- The last day someone worked, set when they are made inactive. Payroll pays
-- up to and including it. Empty for everyone who is still here.
ALTER TABLE "staff" ADD COLUMN "left_on" DATE;
ALTER TABLE "trainers" ADD COLUMN "left_on" DATE;
