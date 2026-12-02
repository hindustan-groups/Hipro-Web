-- CreateTable: WorkSphere Core (WorkProject, WorkTask, WorkSubtask, WorkTaskComment, WorkActivityLog, WorkNotification)

CREATE TABLE IF NOT EXISTS "WorkProject" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "portal" TEXT NOT NULL DEFAULT 'general',
  "status" TEXT NOT NULL DEFAULT 'PLANNING',
  "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deadline" TIMESTAMP(3) NOT NULL,
  "managerId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkProject_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkTask" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "assignedToId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deadline" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkSubtask" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "isCompleted" BOOLEAN NOT NULL DEFAULT false,
  "completedAt" TIMESTAMP(3),
  "createdById" TEXT,
  "completedById" TEXT,
  "deadline" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkSubtask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkTaskComment" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkTaskComment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkActivityLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "description" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkNotification" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "relatedEntityType" TEXT,
  "relatedEntityId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "WorkProject_status_idx" ON "WorkProject"("status");
CREATE INDEX IF NOT EXISTS "WorkProject_managerId_idx" ON "WorkProject"("managerId");
CREATE INDEX IF NOT EXISTS "WorkProject_deadline_idx" ON "WorkProject"("deadline");
CREATE INDEX IF NOT EXISTS "WorkTask_projectId_idx" ON "WorkTask"("projectId");
CREATE INDEX IF NOT EXISTS "WorkTask_assignedToId_idx" ON "WorkTask"("assignedToId");
CREATE INDEX IF NOT EXISTS "WorkTask_status_idx" ON "WorkTask"("status");
CREATE INDEX IF NOT EXISTS "WorkTask_priority_idx" ON "WorkTask"("priority");
CREATE INDEX IF NOT EXISTS "WorkTask_deadline_idx" ON "WorkTask"("deadline");
CREATE INDEX IF NOT EXISTS "WorkSubtask_taskId_idx" ON "WorkSubtask"("taskId");
CREATE INDEX IF NOT EXISTS "WorkTaskComment_taskId_idx" ON "WorkTaskComment"("taskId");
CREATE INDEX IF NOT EXISTS "WorkActivityLog_userId_idx" ON "WorkActivityLog"("userId");
CREATE INDEX IF NOT EXISTS "WorkActivityLog_createdAt_idx" ON "WorkActivityLog"("createdAt");
CREATE INDEX IF NOT EXISTS "WorkNotification_userId_isRead_idx" ON "WorkNotification"("userId", "isRead");
