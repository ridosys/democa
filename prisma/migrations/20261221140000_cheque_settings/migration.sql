BEGIN;
-- CreateTable
CREATE TABLE IF NOT EXISTS "ChequeSettings" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "domestic" INTEGER NOT NULL DEFAULT 20,
    "abroad" INTEGER NOT NULL DEFAULT 60,
    "holidays" JSONB NOT NULL DEFAULT '[]',
    "thresholds" INTEGER[] NOT NULL DEFAULT ARRAY[7, 3, 1]::INTEGER[],
    "stale" INTEGER NOT NULL DEFAULT 30,
    "ocr" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CHECK (id='main' AND domestic BETWEEN 1 AND 3650 AND abroad BETWEEN 1 AND 3650
      AND stale BETWEEN 1 AND 3650 AND cardinality(thresholds)>0
      AND 0 < ALL(thresholds) AND 3650 >= ALL(thresholds)
      AND jsonb_typeof(holidays)='array'),
    CONSTRAINT "ChequeSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ChequeSettingsChange" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "field" TEXT NOT NULL,
    "previous" JSONB NOT NULL,
    "value" JSONB NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeSettingsChange_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ChequeSettingsChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ChequeSettingsChange_createdAt_idx" ON "ChequeSettingsChange"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ChequeSettingsChange_version_field_key" ON "ChequeSettingsChange"("version", "field");

INSERT INTO "ChequeSettings" (id) VALUES ('main') ON CONFLICT (id) DO NOTHING;
COMMIT;
