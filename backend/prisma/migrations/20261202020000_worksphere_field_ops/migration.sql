-- CreateTable: FieldCheckIn and SiteVisit for WorkSphere Field Operations

CREATE TABLE IF NOT EXISTS "FieldCheckIn" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'CHECK_IN',
  "photo" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "accuracy" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "address" TEXT NOT NULL DEFAULT 'Remote Field Location',
  "city" TEXT NOT NULL DEFAULT '',
  "state" TEXT NOT NULL DEFAULT '',
  "country" TEXT NOT NULL DEFAULT 'India',
  "purpose" TEXT NOT NULL DEFAULT 'CLIENT_VISIT',
  "notes" TEXT NOT NULL DEFAULT '',
  "projectId" TEXT,
  "taskId" TEXT,
  "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FieldCheckIn_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SiteVisit" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "destinationName" TEXT NOT NULL,
  "contactPerson" TEXT NOT NULL DEFAULT '',
  "contactPhone" TEXT NOT NULL DEFAULT '',
  "purpose" TEXT NOT NULL DEFAULT 'CLIENT_MEETING',
  "workDone" TEXT NOT NULL,
  "photo" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "accuracy" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "address" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "state" TEXT NOT NULL DEFAULT '',
  "stopNumber" INTEGER NOT NULL DEFAULT 1,
  "projectId" TEXT,
  "taskId" TEXT,
  "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SiteVisit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "FieldCheckIn_employeeId_timestamp_idx" ON "FieldCheckIn"("employeeId", "timestamp");
CREATE INDEX IF NOT EXISTS "FieldCheckIn_type_idx" ON "FieldCheckIn"("type");
CREATE INDEX IF NOT EXISTS "SiteVisit_employeeId_timestamp_idx" ON "SiteVisit"("employeeId", "timestamp");
