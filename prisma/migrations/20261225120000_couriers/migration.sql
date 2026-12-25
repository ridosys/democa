BEGIN;
CREATE TABLE "Courier" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "address" TEXT,
  "notes" TEXT,
  "accessKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "Courier_accessKey_key" ON "Courier"("accessKey");
ALTER TABLE "WebOrder" ADD COLUMN "courierId" TEXT REFERENCES "Courier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "WebOrder_courierId_stage_idx" ON "WebOrder"("courierId", "stage");
COMMIT;
