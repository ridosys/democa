-- CreateTable
CREATE TABLE "StoreAccount" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "addresses" JSONB NOT NULL DEFAULT '[]',
    "sessionHash" TEXT,
    "expires" TIMESTAMP(3),

    CONSTRAINT "StoreAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StorePurchase" (
    "orderId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StorePurchase_pkey" PRIMARY KEY ("orderId")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoreAccount_email_key" ON "StoreAccount"("email");

-- CreateIndex
CREATE UNIQUE INDEX "StoreAccount_sessionHash_key" ON "StoreAccount"("sessionHash");

-- CreateIndex
CREATE INDEX "StorePurchase_accountId_createdAt_idx" ON "StorePurchase"("accountId", "createdAt");

-- AddForeignKey
ALTER TABLE "StorePurchase" ADD CONSTRAINT "StorePurchase_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "WebOrder"("orderId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorePurchase" ADD CONSTRAINT "StorePurchase_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "StoreAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

