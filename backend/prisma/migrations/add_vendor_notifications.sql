CREATE TABLE IF NOT EXISTS "VendorNotification" (
  "id" TEXT NOT NULL,
  "vendorId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'GENERAL',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "isDismissed" BOOLEAN NOT NULL DEFAULT false,
  "sentBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt" TIMESTAMP(3),
  CONSTRAINT "VendorNotification_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "VendorNotification"
  ADD CONSTRAINT "VendorNotification_vendorId_fkey"
  FOREIGN KEY ("vendorId")
  REFERENCES "VendorApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "VendorNotification_vendorId_idx" ON "VendorNotification"("vendorId");
CREATE INDEX IF NOT EXISTS "VendorNotification_isRead_idx" ON "VendorNotification"("isRead");
