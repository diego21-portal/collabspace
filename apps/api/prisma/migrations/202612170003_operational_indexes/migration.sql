-- Additive indexes matching existing scoped order-by patterns. No row changes.
-- Intended for the local database with the API stopped; CREATE INDEX locks writes.
BEGIN;
CREATE INDEX "WorkspaceMember_userId_joinedAt_workspaceId_idx" ON "WorkspaceMember"("userId", "joinedAt" DESC, "workspaceId");
CREATE INDEX "Page_workspaceId_createdAt_id_idx" ON "Page"("workspaceId", "createdAt", "id");
CREATE INDEX "KanbanTask_workspaceId_createdAt_id_idx" ON "KanbanTask"("workspaceId", "createdAt", "id");
COMMIT;
