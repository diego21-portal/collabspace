-- Additive: no existing document or task is modified.
BEGIN;
CREATE TABLE "Whiteboard" (
    "workspaceId" TEXT NOT NULL,
    "graph" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Whiteboard_pkey" PRIMARY KEY ("workspaceId"),
    CONSTRAINT "Whiteboard_version_check" CHECK ("version" > 0),
    CONSTRAINT "Whiteboard_graph_check" CHECK (jsonb_typeof("graph") = 'object' AND "graph" ? 'nodes' AND "graph" ? 'edges' AND jsonb_typeof("graph"->'nodes') = 'array' AND jsonb_typeof("graph"->'edges') = 'array')
);
ALTER TABLE "Whiteboard" ADD CONSTRAINT "Whiteboard_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
