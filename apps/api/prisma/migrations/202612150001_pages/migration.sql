CREATE TABLE "Page" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "parentId" TEXT,
  "title" TEXT NOT NULL,
  "content" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "depth" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Page_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Page_depth_check" CHECK (("parentId" IS NULL AND "depth" = 0) OR ("parentId" IS NOT NULL AND "depth" BETWEEN 1 AND 7)),
  CONSTRAINT "Page_version_check" CHECK ("version" >= 1),
  CONSTRAINT "Page_not_own_parent" CHECK ("parentId" IS NULL OR "parentId" <> "id")
);
CREATE UNIQUE INDEX "Page_workspaceId_id_key" ON "Page"("workspaceId", "id");
CREATE INDEX "Page_workspaceId_parentId_createdAt_idx" ON "Page"("workspaceId", "parentId", "createdAt");
ALTER TABLE "Page" ADD CONSTRAINT "Page_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Page" ADD CONSTRAINT "Page_workspaceId_parentId_fkey" FOREIGN KEY ("workspaceId", "parentId") REFERENCES "Page"("workspaceId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;
