-- B5: outbox, contract bank account, event kind/capacity, AI usage.
CREATE TYPE "OutboxChannel" AS ENUM ('EMAIL', 'SMS', 'WHATSAPP');
CREATE TYPE "OutboxStatus" AS ENUM ('QUEUED', 'SENT', 'FAILED', 'LOGGED', 'NOT_SENT');

CREATE TABLE "outbox_messages" (
    "id" TEXT NOT NULL,
    "tenant_id" VARCHAR(30) NOT NULL,
    "channel" "OutboxChannel" NOT NULL,
    "to" VARCHAR(191) NOT NULL,
    "subject" VARCHAR(200),
    "body" TEXT NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'QUEUED',
    "provider_id" VARCHAR(100),
    "error" VARCHAR(255),
    "source" VARCHAR(30) NOT NULL,
    "source_id" VARCHAR(40),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),
    CONSTRAINT "outbox_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "outbox_messages_tenant_id_idx" ON "outbox_messages"("tenant_id");
CREATE INDEX "outbox_messages_status_idx" ON "outbox_messages"("status");

CREATE TABLE "ai_usage" (
    "tenant_id" VARCHAR(30) NOT NULL,
    "month" DATE NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("tenant_id", "month")
);

ALTER TABLE "contracts" ADD COLUMN "bank_account" VARCHAR(40);
ALTER TABLE "events" ADD COLUMN "kind" VARCHAR(20) NOT NULL DEFAULT 'Workshop';
ALTER TABLE "events" ADD COLUMN "capacity" INTEGER;
