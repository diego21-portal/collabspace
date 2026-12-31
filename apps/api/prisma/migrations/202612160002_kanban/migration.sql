-- Additive: no existing document, review or Yjs state is changed.
BEGIN;
CREATE TYPE "KanbanStatus" AS ENUM ('TODO', 'DOING', 'DONE');
CREATE TYPE "KanbanPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TABLE "KanbanTask" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" "KanbanStatus" NOT NULL DEFAULT 'TODO',
    "priority" "KanbanPriority" NOT NULL DEFAULT 'MEDIUM',
    "creatorId" TEXT,
    "assigneeWorkspaceId" TEXT,
    "assigneeId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "KanbanTask_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "KanbanTask_title_check" CHECK (char_length(btrim("title")) BETWEEN 1 AND 120),
    CONSTRAINT "KanbanTask_description_check" CHECK (char_length("description") <= 2000),
    CONSTRAINT "KanbanTask_version_check" CHECK ("version" > 0),
    CONSTRAINT "KanbanTask_assignee_scope_check" CHECK (
      ("assigneeWorkspaceId" IS NULL AND "assigneeId" IS NULL) OR
      ("assigneeWorkspaceId" IS NOT NULL AND "assigneeId" IS NOT NULL AND "assigneeWorkspaceId" = "workspaceId")
    )
);
CREATE INDEX "KanbanTask_workspaceId_status_createdAt_id_idx" ON "KanbanTask"("workspaceId", "status", "createdAt", "id");
CREATE INDEX "KanbanTask_creatorId_idx" ON "KanbanTask"("creatorId");
CREATE INDEX "KanbanTask_assigneeWorkspaceId_assigneeId_idx" ON "KanbanTask"("assigneeWorkspaceId", "assigneeId");
ALTER TABLE "KanbanTask" ADD CONSTRAINT "KanbanTask_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KanbanTask" ADD CONSTRAINT "KanbanTask_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "KanbanTask" ADD CONSTRAINT "KanbanTask_assigneeWorkspaceId_assigneeId_fkey" FOREIGN KEY ("assigneeWorkspaceId", "assigneeId") REFERENCES "WorkspaceMember"("workspaceId", "userId") ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;
