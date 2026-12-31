-- Additive, private immutable binary objects. No changes to existing resources.
BEGIN;
CREATE TABLE "WorkspaceFile" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "uploaderId" TEXT,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkspaceFile_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkspaceFile_size_check" CHECK ("size" BETWEEN 1 AND 2097152 AND octet_length("data") = "size"),
    CONSTRAINT "WorkspaceFile_name_check" CHECK ("name" ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{0,119}$' AND lower("name") ~ '\.(txt|md|csv|json|pdf|png|jpg|jpeg|webp)$'),
    CONSTRAINT "WorkspaceFile_hash_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$')
);
CREATE INDEX "WorkspaceFile_workspaceId_createdAt_id_idx" ON "WorkspaceFile"("workspaceId", "createdAt", "id");
CREATE INDEX "WorkspaceFile_uploaderId_idx" ON "WorkspaceFile"("uploaderId");
ALTER TABLE "WorkspaceFile" ADD CONSTRAINT "WorkspaceFile_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceFile" ADD CONSTRAINT "WorkspaceFile_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;
