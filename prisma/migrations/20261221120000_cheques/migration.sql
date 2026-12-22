-- CreateEnum
CREATE TYPE "ChequeType" AS ENUM ('RECEIVED', 'ISSUED');

-- CreateEnum
CREATE TYPE "ChequeStatus" AS ENUM ('RECEIVED', 'ISSUED', 'PENDING_DEPOSIT', 'DEPOSITED', 'CLEARED', 'BOUNCED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChequePhase" AS ENUM ('PENDING', 'RELEASED', 'POSTED', 'REVERSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PermissionKey" ADD VALUE 'CHEQUES_VIEW';
ALTER TYPE "PermissionKey" ADD VALUE 'CHEQUES_MANAGE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentMethod" ADD VALUE 'BANK_CARD';
ALTER TYPE "PaymentMethod" ADD VALUE 'CHEQUE';

-- AlterTable
ALTER TABLE "SupplierPayment" ADD COLUMN     "chequeAllocationId" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "chequeAllocationId" TEXT;

-- CreateTable
CREATE TABLE "ChequeBankAccount" (
    "id" TEXT NOT NULL,
    "alias" TEXT NOT NULL,

    CONSTRAINT "ChequeBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cheque" (
    "bankAccountId" TEXT,
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "type" "ChequeType" NOT NULL,
    "bank" TEXT NOT NULL,
    "branch" TEXT,
    "holder" TEXT NOT NULL,
    "accountLast4" TEXT,
    "beneficiary" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'MAD',
    "issueDate" DATE NOT NULL,
    "location" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "received" DATE,
    "planned" DATE,
    "deadline" DATE NOT NULL,
    "deposited" TIMESTAMP(3),
    "cleared" TIMESTAMP(3),
    "rejected" TIMESTAMP(3),
    "rejection" TEXT,
    "status" "ChequeStatus" NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Cheque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeAllocation" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "purchaseId" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "phase" "ChequePhase" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeStatusHistory" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "previous" "ChequeStatus",
    "status" "ChequeStatus" NOT NULL,
    "actorId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeAttachment" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "asset" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeAlert" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChequeBankAccount_alias_key" ON "ChequeBankAccount"("alias");

-- CreateIndex
CREATE UNIQUE INDEX "Cheque_reference_key" ON "Cheque"("reference");

-- CreateIndex
CREATE INDEX "Cheque_bankAccountId_idx" ON "Cheque"("bankAccountId");

-- CreateIndex
CREATE INDEX "Cheque_status_deadline_idx" ON "Cheque"("status", "deadline");

-- CreateIndex
CREATE INDEX "Cheque_planned_idx" ON "Cheque"("planned");

-- CreateIndex
CREATE INDEX "Cheque_customerId_idx" ON "Cheque"("customerId");

-- CreateIndex
CREATE INDEX "Cheque_supplierId_idx" ON "Cheque"("supplierId");

-- CreateIndex
CREATE INDEX "Cheque_bank_number_idx" ON "Cheque"("bank", "number");

-- CreateIndex
CREATE INDEX "Cheque_type_issueDate_idx" ON "Cheque"("type", "issueDate");

-- CreateIndex
CREATE INDEX "ChequeAllocation_chequeId_phase_idx" ON "ChequeAllocation"("chequeId", "phase");

-- CreateIndex
CREATE INDEX "ChequeAllocation_invoiceId_phase_idx" ON "ChequeAllocation"("invoiceId", "phase");

-- CreateIndex
CREATE INDEX "ChequeAllocation_purchaseId_phase_idx" ON "ChequeAllocation"("purchaseId", "phase");

-- CreateIndex
CREATE INDEX "ChequeStatusHistory_chequeId_createdAt_idx" ON "ChequeStatusHistory"("chequeId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChequeAttachment_asset_key" ON "ChequeAttachment"("asset");

-- CreateIndex
CREATE INDEX "ChequeAttachment_chequeId_idx" ON "ChequeAttachment"("chequeId");

-- CreateIndex
CREATE INDEX "ChequeAlert_createdAt_idx" ON "ChequeAlert"("createdAt");

-- CreateIndex
CREATE INDEX "ChequeAlert_chequeId_idx" ON "ChequeAlert"("chequeId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierPayment_chequeAllocationId_amount_key" ON "SupplierPayment"("chequeAllocationId", "amount");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_chequeAllocationId_amount_key" ON "Payment"("chequeAllocationId", "amount");

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_chequeAllocationId_fkey" FOREIGN KEY ("chequeAllocationId") REFERENCES "ChequeAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_chequeAllocationId_fkey" FOREIGN KEY ("chequeAllocationId") REFERENCES "ChequeAllocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cheque" ADD CONSTRAINT "Cheque_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "ChequeBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cheque" ADD CONSTRAINT "Cheque_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cheque" ADD CONSTRAINT "Cheque_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cheque" ADD CONSTRAINT "Cheque_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cheque" ADD CONSTRAINT "Cheque_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeAllocation" ADD CONSTRAINT "ChequeAllocation_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "Cheque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeAllocation" ADD CONSTRAINT "ChequeAllocation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeAllocation" ADD CONSTRAINT "ChequeAllocation_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "PurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeStatusHistory" ADD CONSTRAINT "ChequeStatusHistory_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "Cheque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeStatusHistory" ADD CONSTRAINT "ChequeStatusHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeAttachment" ADD CONSTRAINT "ChequeAttachment_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "Cheque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeAttachment" ADD CONSTRAINT "ChequeAttachment_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeAlert" ADD CONSTRAINT "ChequeAlert_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "Cheque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Cheque" ADD CHECK (amount > 0 AND
 ((type='RECEIVED' AND "customerId" IS NOT NULL AND "supplierId" IS NULL)
 OR (type='ISSUED' AND "supplierId" IS NOT NULL AND "customerId" IS NULL)));
ALTER TABLE "ChequeAllocation" ADD CHECK (amount > 0 AND num_nonnulls("invoiceId","purchaseId")=1);

-- Enforce reservations even for payments originating outside the cheque module.
CREATE FUNCTION cheque_guard_document() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE reserved numeric; posted numeric; linked boolean; delta numeric;
BEGIN
 IF TG_TABLE_NAME='Invoice' THEN
  SELECT sum(amount) FILTER(WHERE phase='PENDING'),sum(amount) FILTER(WHERE phase='POSTED'),count(*)>0
    INTO reserved,posted,linked FROM "ChequeAllocation" WHERE "invoiceId"=NEW.id;
  IF linked AND NEW."customerId" IS DISTINCT FROM OLD."customerId" THEN RAISE EXCEPTION 'cheque owner'; END IF;
 ELSE
  SELECT sum(amount) FILTER(WHERE phase='PENDING'),sum(amount) FILTER(WHERE phase='POSTED'),count(*)>0
    INTO reserved,posted,linked FROM "ChequeAllocation" WHERE "purchaseId"=NEW.id;
  IF linked AND (NEW."supplierId"<>OLD."supplierId" OR NEW.status<>OLD.status) THEN RAISE EXCEPTION 'cheque owner'; END IF;
 END IF;
 IF (reserved IS NOT NULL AND NEW."paidAmount"+reserved>NEW.total)
 OR (posted IS NOT NULL AND (NEW."paidAmount"<posted OR NEW.total<>OLD.total OR NEW."paidAmount">NEW.total)) THEN
  RAISE EXCEPTION 'cheque reservation';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cheque_invoice BEFORE UPDATE ON "Invoice" FOR EACH ROW EXECUTE FUNCTION cheque_guard_document();
CREATE TRIGGER cheque_order BEFORE UPDATE ON "PurchaseOrder" FOR EACH ROW EXECUTE FUNCTION cheque_guard_document();

CREATE FUNCTION cheque_guard_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP<>'INSERT' AND OLD."chequeAllocationId" IS NOT NULL THEN RAISE EXCEPTION 'immutable cheque payment'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF (NEW.method::text='CHEQUE')<>(NEW."chequeAllocationId" IS NOT NULL) THEN RAISE EXCEPTION 'invalid cheque payment'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cheque_in BEFORE INSERT OR UPDATE OR DELETE ON "Payment" FOR EACH ROW EXECUTE FUNCTION cheque_guard_payment();
CREATE TRIGGER cheque_out BEFORE INSERT OR UPDATE OR DELETE ON "SupplierPayment" FOR EACH ROW EXECUTE FUNCTION cheque_guard_payment();

-- Reject stale absolute paidAmount writes from concurrent legacy editors.
CREATE FUNCTION cheque_reconcile() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE confirmed numeric; stored numeric;
BEGIN
 IF TG_TABLE_NAME='Invoice' THEN
  IF NOT EXISTS(SELECT FROM "ChequeAllocation" WHERE "invoiceId"=NEW.id) THEN RETURN NULL; END IF;
  SELECT sum(amount) INTO confirmed FROM "Payment" WHERE "invoiceId"=NEW.id;
  SELECT "paidAmount" INTO stored FROM "Invoice" WHERE id=NEW.id;
 ELSE
  IF NOT EXISTS(SELECT FROM "ChequeAllocation" WHERE "purchaseId"=NEW.id) THEN RETURN NULL; END IF;
  SELECT sum(amount) INTO confirmed FROM "SupplierPayment" WHERE "purchaseOrderId"=NEW.id;
  SELECT "paidAmount" INTO stored FROM "PurchaseOrder" WHERE id=NEW.id;
 END IF;
 IF coalesce(confirmed,0)<>stored THEN RAISE EXCEPTION 'payment mismatch'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER reconcile_in AFTER UPDATE OF "paidAmount" ON "Invoice" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION cheque_reconcile();
CREATE CONSTRAINT TRIGGER reconcile_out AFTER UPDATE OF "paidAmount" ON "PurchaseOrder" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION cheque_reconcile();
