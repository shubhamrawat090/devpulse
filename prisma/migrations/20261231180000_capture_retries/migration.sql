-- Existing and non-capture sources keep NULL keys.
ALTER TABLE "Source" ADD COLUMN "captureKey" TEXT,
ADD COLUMN "requestDigest" TEXT;

CREATE UNIQUE INDEX "Source_ownerId_captureKey_key" ON "Source"("ownerId", "captureKey");
