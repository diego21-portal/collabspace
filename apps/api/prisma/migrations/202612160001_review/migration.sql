-- Additive migration: existing pages, revisions and Yjs state are untouched.
CREATE TABLE "PageComment" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "authorId" TEXT,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    CONSTRAINT "PageComment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PageComment_body_check" CHECK (char_length(btrim("body")) BETWEEN 1 AND 2000),
    CONSTRAINT "PageComment_resolution_check" CHECK ("resolvedAt" IS NOT NULL OR "resolvedById" IS NULL)
);
CREATE TABLE "PageVersion" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "authorId" TEXT,
    "authorName" TEXT NOT NULL,
    "sourceVersion" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PageVersion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PageVersion_revision_check" CHECK ("sourceVersion" > 0),
    CONSTRAINT "PageVersion_label_check" CHECK (char_length(btrim("label")) BETWEEN 1 AND 80)
);
CREATE INDEX "PageComment_pageId_createdAt_id_idx" ON "PageComment"("pageId", "createdAt", "id");
CREATE INDEX "PageComment_authorId_idx" ON "PageComment"("authorId");
CREATE INDEX "PageComment_resolvedById_idx" ON "PageComment"("resolvedById");
CREATE UNIQUE INDEX "PageVersion_pageId_sourceVersion_key" ON "PageVersion"("pageId", "sourceVersion");
CREATE INDEX "PageVersion_authorId_idx" ON "PageVersion"("authorId");
ALTER TABLE "PageComment" ADD CONSTRAINT "PageComment_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageComment" ADD CONSTRAINT "PageComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PageComment" ADD CONSTRAINT "PageComment_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PageVersion" ADD CONSTRAINT "PageVersion_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageVersion" ADD CONSTRAINT "PageVersion_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
