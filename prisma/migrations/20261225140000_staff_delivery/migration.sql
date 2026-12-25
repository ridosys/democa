BEGIN;
CREATE TABLE "StaffDelivery" (
  "orderId" TEXT PRIMARY KEY REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "courierId" TEXT REFERENCES "Courier"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "stage" "WebStage" NOT NULL DEFAULT 'CONFIRMED'
);
CREATE INDEX "StaffDelivery_courierId_stage_idx" ON "StaffDelivery"("courierId", "stage");
COMMIT;
