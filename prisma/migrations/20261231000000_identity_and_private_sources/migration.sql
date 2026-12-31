BEGIN;

-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('RESOURCE', 'NOTE');

-- CreateEnum
CREATE TYPE "LearningStatus" AS ENUM ('SAVED', 'IN_PROGRESS', 'STUDIED');

-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('ARTICLE', 'DOCUMENTATION', 'YOUTUBE', 'OTHER');

-- CreateEnum
CREATE TYPE "Category" AS ENUM ('LEARNING_MATERIAL', 'TECHNICAL_REFERENCE', 'PROJECT_INSPIRATION');

-- CreateEnum
CREATE TYPE "Provenance" AS ENUM ('CAPTURED', 'SELF_REPORTED', 'USER_EDITED');

-- CreateEnum
CREATE TYPE "SectionKind" AS ENUM ('OVERVIEW', 'BUILDING', 'LEARNING', 'TIMELINE', 'PROJECTS', 'PROVENANCE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "disabledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenDigest" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "credentialEpoch" INTEGER NOT NULL DEFAULT 0,
    "accountId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(3),
    "refreshTokenExpiresAt" TIMESTAMPTZ(3),
    "idToken" TEXT,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL,

    CONSTRAINT "Source_pkey" PRIMARY KEY ("ownerId","id")
);

-- CreateTable
CREATE TABLE "LearningResource" (
    "ownerId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL DEFAULT 'RESOURCE',
    "originalUrl" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "type" "ResourceType" NOT NULL,
    "title" TEXT,
    "youtubeVideoId" TEXT,
    "channel" TEXT,
    "thumbnail" TEXT,
    "selectedText" TEXT,
    "annotation" TEXT,
    "category" "Category" NOT NULL,
    "status" "LearningStatus" NOT NULL DEFAULT 'SAVED',
    "savedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LearningResource_pkey" PRIMARY KEY ("ownerId","id")
);

-- CreateTable
CREATE TABLE "LearningStatusChange" (
    "id" UUID NOT NULL,
    "ownerId" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "previousStatus" "LearningStatus" NOT NULL,
    "newStatus" "LearningStatus" NOT NULL,
    "changedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningStatusChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkNote" (
    "ownerId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL DEFAULT 'NOTE',
    "text" TEXT NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "provenance" "Provenance" NOT NULL DEFAULT 'SELF_REPORTED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WorkNote_pkey" PRIMARY KEY ("ownerId","id")
);

-- CreateTable
CREATE TABLE "Story" (
    "ownerId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "currentRevisionId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Story_pkey" PRIMARY KEY ("ownerId","id")
);

-- CreateTable
CREATE TABLE "StoryRevision" (
    "ownerId" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "periodStart" TIMESTAMPTZ(3) NOT NULL,
    "periodEnd" TIMESTAMPTZ(3) NOT NULL,
    "timezone" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryRevision_pkey" PRIMARY KEY ("ownerId","id")
);

-- CreateTable
CREATE TABLE "StorySection" (
    "ownerId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "kind" "SectionKind" NOT NULL,
    "position" INTEGER NOT NULL,
    "visible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "StorySection_pkey" PRIMARY KEY ("ownerId","revisionId","kind")
);

-- CreateTable
CREATE TABLE "RevisionSource" (
    "ownerId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "snapshot" TEXT NOT NULL,
    "provenance" "Provenance" NOT NULL,
    "capturedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevisionSource_pkey" PRIMARY KEY ("ownerId","revisionId","sourceId")
);

-- CreateTable
CREATE TABLE "Claim" (
    "ownerId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "sectionKind" "SectionKind" NOT NULL,
    "text" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "provenance" "Provenance" NOT NULL DEFAULT 'SELF_REPORTED',

    CONSTRAINT "Claim_pkey" PRIMARY KEY ("ownerId","revisionId","id")
);

-- CreateTable
CREATE TABLE "EvidenceLink" (
    "ownerId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,

    CONSTRAINT "EvidenceLink_pkey" PRIMARY KEY ("ownerId","revisionId","claimId","sourceId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenDigest_key" ON "Session"("tokenDigest");

-- CreateIndex
CREATE INDEX "Session_userId_expiresAt_idx" ON "Session"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "Account"("providerId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_userId_providerId_key" ON "Account"("userId", "providerId");

-- CreateIndex
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Source_ownerId_id_kind_key" ON "Source"("ownerId", "id", "kind");

-- CreateIndex
CREATE INDEX "LearningResource_ownerId_status_savedAt_idx" ON "LearningResource"("ownerId", "status", "savedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LearningResource_ownerId_id_kind_key" ON "LearningResource"("ownerId", "id", "kind");

-- CreateIndex
CREATE INDEX "LearningStatusChange_ownerId_resourceId_changedAt_idx" ON "LearningStatusChange"("ownerId", "resourceId", "changedAt");

-- CreateIndex
CREATE INDEX "WorkNote_ownerId_occurredAt_idx" ON "WorkNote"("ownerId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "WorkNote_ownerId_id_kind_key" ON "WorkNote"("ownerId", "id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "StoryRevision_ownerId_storyId_id_key" ON "StoryRevision"("ownerId", "storyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "StoryRevision_ownerId_storyId_number_key" ON "StoryRevision"("ownerId", "storyId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "StorySection_ownerId_revisionId_position_key" ON "StorySection"("ownerId", "revisionId", "position");

-- CreateIndex
CREATE INDEX "RevisionSource_ownerId_sourceId_idx" ON "RevisionSource"("ownerId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Claim_ownerId_revisionId_sectionKind_position_key" ON "Claim"("ownerId", "revisionId", "sectionKind", "position");

-- CreateIndex
CREATE INDEX "EvidenceLink_ownerId_revisionId_sourceId_idx" ON "EvidenceLink"("ownerId", "revisionId", "sourceId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Source" ADD CONSTRAINT "Source_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningResource" ADD CONSTRAINT "LearningResource_ownerId_id_kind_fkey" FOREIGN KEY ("ownerId", "id", "kind") REFERENCES "Source"("ownerId", "id", "kind") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "LearningStatusChange" ADD CONSTRAINT "LearningStatusChange_ownerId_resourceId_fkey" FOREIGN KEY ("ownerId", "resourceId") REFERENCES "LearningResource"("ownerId", "id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "WorkNote" ADD CONSTRAINT "WorkNote_ownerId_id_kind_fkey" FOREIGN KEY ("ownerId", "id", "kind") REFERENCES "Source"("ownerId", "id", "kind") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_ownerId_id_currentRevisionId_fkey" FOREIGN KEY ("ownerId", "id", "currentRevisionId") REFERENCES "StoryRevision"("ownerId", "storyId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StoryRevision" ADD CONSTRAINT "StoryRevision_ownerId_storyId_fkey" FOREIGN KEY ("ownerId", "storyId") REFERENCES "Story"("ownerId", "id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "StorySection" ADD CONSTRAINT "StorySection_ownerId_revisionId_fkey" FOREIGN KEY ("ownerId", "revisionId") REFERENCES "StoryRevision"("ownerId", "id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "RevisionSource" ADD CONSTRAINT "RevisionSource_ownerId_revisionId_fkey" FOREIGN KEY ("ownerId", "revisionId") REFERENCES "StoryRevision"("ownerId", "id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "RevisionSource" ADD CONSTRAINT "RevisionSource_ownerId_sourceId_fkey" FOREIGN KEY ("ownerId", "sourceId") REFERENCES "Source"("ownerId", "id") ON DELETE NO ACTION ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_ownerId_revisionId_sectionKind_fkey" FOREIGN KEY ("ownerId", "revisionId", "sectionKind") REFERENCES "StorySection"("ownerId", "revisionId", "kind") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_ownerId_revisionId_claimId_fkey" FOREIGN KEY ("ownerId", "revisionId", "claimId") REFERENCES "Claim"("ownerId", "revisionId", "id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_ownerId_revisionId_sourceId_fkey" FOREIGN KEY ("ownerId", "revisionId", "sourceId") REFERENCES "RevisionSource"("ownerId", "revisionId", "sourceId") ON DELETE CASCADE ON UPDATE RESTRICT;

-- Better Auth uses versioned XChaCha20-Poly1305 envelopes. Refuse legacy plaintext.
ALTER TABLE "Account" ADD CONSTRAINT "github_identity" CHECK (
    "providerId" = 'github' AND "accountId" ~ '^[1-9][0-9]*$'
    AND "password" IS NULL AND "idToken" IS NULL
    AND (("accessToken" IS NULL AND "refreshToken" IS NULL)
      OR ("accessToken" IS NOT NULL AND "refreshToken" IS NOT NULL
        AND "accessTokenExpiresAt" IS NOT NULL AND "refreshTokenExpiresAt" IS NOT NULL
        AND "accessToken" ~ '^[$]ba[$][0-9]+[$][0-9a-f]{82,}$'
        AND "refreshToken" ~ '^[$]ba[$][0-9]+[$][0-9a-f]{82,}$'))
);
ALTER TABLE "Session" ADD CONSTRAINT "session_digest" CHECK ("tokenDigest" ~ '^[a-f0-9]{64}$');
ALTER TABLE "LearningResource" ADD CHECK ("kind" = 'RESOURCE');
ALTER TABLE "WorkNote" ADD CHECK ("kind" = 'NOTE' AND "provenance" = 'SELF_REPORTED' AND length(btrim("text")) > 0);
ALTER TABLE "StoryRevision" ADD CHECK ("number" > 0 AND "periodStart" < "periodEnd");
ALTER TABLE "StorySection" ADD CHECK ("position" BETWEEN 0 AND 5);
ALTER TABLE "Claim" ADD CHECK ("position" >= 0 AND length(btrim("text")) > 0);

CREATE FUNCTION check_account_zone() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_timezone_names WHERE name = NEW."timezone") THEN
        RAISE EXCEPTION 'Invalid timezone';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER user_zone BEFORE INSERT OR UPDATE OF "timezone" ON "User"
    FOR EACH ROW EXECUTE FUNCTION check_account_zone();
CREATE TRIGGER revision_zone BEFORE INSERT ON "StoryRevision"
    FOR EACH ROW EXECUTE FUNCTION check_account_zone();

-- A status mutation and its history entry must succeed or roll back together.
CREATE FUNCTION record_learning_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO "LearningStatusChange" ("id","ownerId","resourceId","previousStatus","newStatus","changedAt")
    VALUES (gen_random_uuid(), NEW."ownerId", NEW."id", OLD."status", NEW."status", clock_timestamp());
    RETURN NEW;
END;
$$;
CREATE TRIGGER status_history AFTER UPDATE OF "status" ON "LearningResource"
    FOR EACH ROW WHEN (OLD."status" IS DISTINCT FROM NEW."status")
    EXECUTE FUNCTION record_learning_transition();

-- Direct edits are forbidden. Parent deletions still cascade for account erasure.
CREATE FUNCTION preserve_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'History is append-only';
END;
$$;
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['LearningStatusChange','StoryRevision','StorySection','Claim','RevisionSource','EvidenceLink']
    LOOP
        EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON %I
                        FOR EACH ROW EXECUTE FUNCTION preserve_history()', t);
    END LOOP;
END;
$$;

-- A revision is assembled before advancing the pointer. Serialize with pointer changes.
CREATE FUNCTION guard_revision_insert() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
    SELECT current_rev."number" INTO n FROM "StoryRevision" r
    JOIN "Story" s ON (s."ownerId",s."id") = (r."ownerId",r."storyId")
    LEFT JOIN "StoryRevision" current_rev ON
        (current_rev."ownerId", current_rev."id") = (s."ownerId",s."currentRevisionId")
    WHERE (r."ownerId",r."id") = (NEW."ownerId",NEW."revisionId") FOR UPDATE OF s;
    IF n IS NOT NULL AND n >= (SELECT "number" FROM "StoryRevision"
        WHERE ("ownerId","id") = (NEW."ownerId",NEW."revisionId")) THEN
        RAISE EXCEPTION 'Revision is closed';
    END IF;
    RETURN NEW;
END;
$$;
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['StorySection','Claim','RevisionSource','EvidenceLink']
    LOOP
        EXECUTE format('CREATE TRIGGER open_revision BEFORE INSERT ON %I
                        FOR EACH ROW EXECUTE FUNCTION guard_revision_insert()', t);
    END LOOP;
END;
$$;
CREATE FUNCTION advance_story() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD."currentRevisionId" IS NOT NULL AND NOT EXISTS (
        SELECT FROM "StoryRevision" newer JOIN "StoryRevision" older
          ON (newer."ownerId",newer."storyId") = (older."ownerId",older."storyId")
        WHERE newer."ownerId" = OLD."ownerId" AND newer."storyId" = OLD."id"
          AND older."id" = OLD."currentRevisionId" AND newer."id" = NEW."currentRevisionId"
          AND newer."number" > older."number"
    ) THEN RAISE EXCEPTION 'Cannot rewind history'; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER advance_only BEFORE UPDATE OF "currentRevisionId" ON "Story"
    FOR EACH ROW WHEN (OLD."currentRevisionId" IS DISTINCT FROM NEW."currentRevisionId")
    EXECUTE FUNCTION advance_story();

COMMIT;
