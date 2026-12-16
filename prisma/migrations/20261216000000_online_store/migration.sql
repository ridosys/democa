-- CreateEnum
CREATE TYPE "WebStage" AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PermissionKey" ADD VALUE 'ECOMMERCE_VIEW';
ALTER TYPE "PermissionKey" ADD VALUE 'ECOMMERCE_MANAGE';

-- AlterEnum
ALTER TYPE "OrderSource" ADD VALUE 'ECOMMERCE';

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "onlineName" TEXT;

-- CreateTable
CREATE TABLE "Store" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "draft" JSONB NOT NULL,
    "live" JSONB,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Store_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreRevision" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreListing" (
    "productId" TEXT NOT NULL,
    "visible" BOOLEAN NOT NULL DEFAULT false,
    "starts" TIMESTAMP(3),
    "ends" TIMESTAMP(3),
    "slug" TEXT NOT NULL,
    "price" DECIMAL(10,2),
    "compare" DECIMAL(10,2),
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "content" JSONB NOT NULL,

    CONSTRAINT "StoreListing_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "WebOrder" (
    "orderId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "stage" "WebStage" NOT NULL DEFAULT 'PENDING',
    "carrier" TEXT,
    "tracking" TEXT,
    "address" JSONB NOT NULL,
    "payment" TEXT NOT NULL,
    "shipping" DECIMAL(10,2) NOT NULL,
    "discount" DECIMAL(10,2) NOT NULL,
    "expires" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "couponId" TEXT,
    "buyer" TEXT NOT NULL,

    CONSTRAINT "WebOrder_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "StoreCoupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "kind" TEXT NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "minimum" DECIMAL(10,2) NOT NULL,
    "starts" TIMESTAMP(3),
    "ends" TIMESTAMP(3),
    "maximum" INTEGER,
    "perBuyer" INTEGER,
    "productId" TEXT,
    "categoryId" TEXT,

    CONSTRAINT "StoreCoupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreThrottle" (
    "id" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "until" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreThrottle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreSubscriber" (
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreSubscriber_pkey" PRIMARY KEY ("email")
);

-- CreateIndex
CREATE INDEX "StoreRevision_storeId_createdAt_idx" ON "StoreRevision"("storeId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StoreListing_slug_key" ON "StoreListing"("slug");

-- CreateIndex
CREATE INDEX "StoreListing_visible_starts_ends_idx" ON "StoreListing"("visible", "starts", "ends");

-- CreateIndex
CREATE UNIQUE INDEX "WebOrder_requestId_key" ON "WebOrder"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "WebOrder_tokenHash_key" ON "WebOrder"("tokenHash");

-- CreateIndex
CREATE INDEX "WebOrder_stage_expires_idx" ON "WebOrder"("stage", "expires");

-- CreateIndex
CREATE INDEX "WebOrder_couponId_buyer_idx" ON "WebOrder"("couponId", "buyer");

-- CreateIndex
CREATE UNIQUE INDEX "StoreCoupon_code_key" ON "StoreCoupon"("code");

-- CreateIndex
CREATE INDEX "StoreThrottle_until_idx" ON "StoreThrottle"("until");

-- AddForeignKey
ALTER TABLE "StoreRevision" ADD CONSTRAINT "StoreRevision_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreListing" ADD CONSTRAINT "StoreListing_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebOrder" ADD CONSTRAINT "WebOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebOrder" ADD CONSTRAINT "WebOrder_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "StoreCoupon"("id") ON DELETE SET NULL ON UPDATE CASCADE;


INSERT INTO "FeatureDefault" ("id","businessTypeId","key","enabled","updatedAt")
SELECT 'store_' || "id","id",'ECOMMERCE',false,CURRENT_TIMESTAMP FROM "BusinessTypeDef"
ON CONFLICT ("businessTypeId","key") DO NOTHING;
