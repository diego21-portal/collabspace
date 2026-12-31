-- Additive conversion: existing REST documents remain untouched.
ALTER TABLE "Page" ADD COLUMN "collaborative" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "yState" BYTEA,
  ADD COLUMN "persistedAt" TIMESTAMP(3);
ALTER TABLE "Page" ADD CONSTRAINT "Page_collaboration_state_check"
  CHECK (("collaborative" AND "yState" IS NOT NULL AND "persistedAt" IS NOT NULL)
     OR (NOT "collaborative" AND "yState" IS NULL AND "persistedAt" IS NULL));
