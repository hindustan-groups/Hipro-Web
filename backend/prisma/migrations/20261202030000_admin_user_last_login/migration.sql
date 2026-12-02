-- AlterTable: Track staff/admin first login & activation timestamp
ALTER TABLE "AdminUser"
  ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3);
