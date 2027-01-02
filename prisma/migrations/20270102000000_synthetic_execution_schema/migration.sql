-- Synthetic schema only. No existing identity is enrolled.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "sync_connection" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "account_row_id" TEXT NOT NULL,
    "github_subject" TEXT NOT NULL,
    "auth_generation" BIGINT NOT NULL DEFAULT 1,
    "auth_state" TEXT NOT NULL,
    "last_full_success_at" TIMESTAMPTZ(3),
    "last_success_scope" BYTEA,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_connection_pkey" PRIMARY KEY ("owner_id","connection_id")
);

-- CreateTable
CREATE TABLE "sync_selection" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "selection_id" UUID NOT NULL,
    "repository_ref" TEXT NOT NULL,
    "installation_ref" TEXT NOT NULL,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "grant_state" TEXT NOT NULL,
    "verified_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_selection_pkey" PRIMARY KEY ("owner_id","connection_id","selection_id")
);

-- CreateTable
CREATE TABLE "sync_job" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "request_key" UUID NOT NULL,
    "fingerprint" BYTEA NOT NULL,
    "scope_hash" BYTEA NOT NULL,
    "admitted_generation" BIGINT NOT NULL,
    "generation" BIGINT NOT NULL,
    "kind" TEXT NOT NULL,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "window_end" TIMESTAMPTZ(3) NOT NULL,
    "state" TEXT NOT NULL,
    "active_unit_id" UUID NOT NULL,
    "dispatch_id" UUID NOT NULL,
    "revision" BIGINT NOT NULL DEFAULT 0,
    "fence" BIGINT NOT NULL DEFAULT 0,
    "holder" UUID,
    "expires_at" TIMESTAMPTZ(3),
    "failures" INTEGER NOT NULL DEFAULT 0,
    "recovery_round" INTEGER NOT NULL DEFAULT 0,
    "no_progress_expiries" INTEGER NOT NULL DEFAULT 0,
    "retry_floor" TIMESTAMPTZ(3),
    "round_deadline" TIMESTAMPTZ(3) NOT NULL,
    "error_code" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_job_pkey" PRIMARY KEY ("owner_id","connection_id","job_id")
);

-- CreateTable
CREATE TABLE "sync_unit" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "selection_id" UUID NOT NULL,
    "activity_kind" TEXT NOT NULL,
    "partition_key" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "checkpoint_version" SMALLINT NOT NULL DEFAULT 1,
    "revision" BIGINT NOT NULL DEFAULT 0,
    "next_page" BIGINT NOT NULL DEFAULT 0,
    "next_cursor" TEXT,
    "safe_through" TIMESTAMPTZ(3),
    "done" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_unit_pkey" PRIMARY KEY ("owner_id","connection_id","job_id","unit_id")
);

-- CreateTable
CREATE TABLE "sync_dispatch" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "dispatch_id" UUID NOT NULL,
    "sequence_no" BIGINT NOT NULL,
    "state" TEXT NOT NULL,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "next_attempt_at" TIMESTAMPTZ(3) NOT NULL,
    "accepted_at" TIMESTAMPTZ(3),
    "relay_holder" UUID,
    "relay_until" TIMESTAMPTZ(3),
    "relay_version" BIGINT NOT NULL DEFAULT 0,
    "sends" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_dispatch_pkey" PRIMARY KEY ("owner_id","connection_id","job_id","dispatch_id")
);

-- CreateTable
CREATE TABLE "sync_effect" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "effect_key" TEXT NOT NULL,
    "page_revision" BIGINT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "synthetic_value" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_effect_pkey" PRIMARY KEY ("owner_id","connection_id","job_id","unit_id","effect_key")
);

-- CreateTable
CREATE TABLE "sync_coverage" (
    "owner_id" TEXT NOT NULL,
    "connection_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "from_at" TIMESTAMPTZ(3) NOT NULL,
    "until_at" TIMESTAMPTZ(3) NOT NULL,
    "proven_revision" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_coverage_pkey" PRIMARY KEY ("owner_id","connection_id","job_id","unit_id","from_at","until_at")
);

-- CreateIndex
CREATE UNIQUE INDEX "sync_connection_account_row_id_key" ON "sync_connection"("account_row_id");

-- CreateIndex
CREATE UNIQUE INDEX "sync_connection_identity_key" ON "sync_connection"("owner_id", "account_row_id", "github_subject");

-- CreateIndex
CREATE UNIQUE INDEX "sync_selection_binding_key" ON "sync_selection"("owner_id", "connection_id", "repository_ref", "installation_ref");

-- CreateIndex
CREATE UNIQUE INDEX "sync_job_request_key" ON "sync_job"("owner_id", "connection_id", "request_key");

-- CreateIndex
CREATE INDEX "sync_unit_selection_idx" ON "sync_unit"("owner_id", "connection_id", "selection_id");

-- CreateIndex
CREATE UNIQUE INDEX "sync_unit_partition_key" ON "sync_unit"("owner_id", "connection_id", "job_id", "selection_id", "activity_kind", "partition_key");

-- CreateIndex
CREATE UNIQUE INDEX "sync_unit_ordinal_key" ON "sync_unit"("owner_id", "connection_id", "job_id", "ordinal");

-- CreateIndex
CREATE UNIQUE INDEX "sync_dispatch_dispatch_id_key" ON "sync_dispatch"("dispatch_id");

-- CreateIndex
CREATE UNIQUE INDEX "sync_dispatch_sequence_key" ON "sync_dispatch"("owner_id", "connection_id", "job_id", "sequence_no");

-- CreateIndex
CREATE UNIQUE INDEX "sync_effect_ordinal_key" ON "sync_effect"("owner_id", "connection_id", "job_id", "unit_id", "ordinal");

-- CreateIndex
CREATE UNIQUE INDEX "account_sync_identity_key" ON "Account"("userId", "id", "accountId");

-- AddForeignKey
ALTER TABLE "sync_connection" ADD CONSTRAINT "sync_connection_account_fk" FOREIGN KEY ("owner_id", "account_row_id", "github_subject") REFERENCES "Account"("userId", "id", "accountId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_selection" ADD CONSTRAINT "sync_selection_connection_fk" FOREIGN KEY ("owner_id", "connection_id") REFERENCES "sync_connection"("owner_id", "connection_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_job" ADD CONSTRAINT "sync_job_connection_fk" FOREIGN KEY ("owner_id", "connection_id") REFERENCES "sync_connection"("owner_id", "connection_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_job" ADD CONSTRAINT "sync_job_active_unit_fk" FOREIGN KEY ("owner_id", "connection_id", "job_id", "active_unit_id") REFERENCES "sync_unit"("owner_id", "connection_id", "job_id", "unit_id") ON DELETE NO ACTION ON UPDATE RESTRICT DEFERRABLE INITIALLY DEFERRED;

-- AddForeignKey
ALTER TABLE "sync_job" ADD CONSTRAINT "sync_job_dispatch_fk" FOREIGN KEY ("owner_id", "connection_id", "job_id", "dispatch_id") REFERENCES "sync_dispatch"("owner_id", "connection_id", "job_id", "dispatch_id") ON DELETE NO ACTION ON UPDATE RESTRICT DEFERRABLE INITIALLY DEFERRED;

-- AddForeignKey
ALTER TABLE "sync_unit" ADD CONSTRAINT "sync_unit_job_fk" FOREIGN KEY ("owner_id", "connection_id", "job_id") REFERENCES "sync_job"("owner_id", "connection_id", "job_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_unit" ADD CONSTRAINT "sync_unit_selection_fk" FOREIGN KEY ("owner_id", "connection_id", "selection_id") REFERENCES "sync_selection"("owner_id", "connection_id", "selection_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_dispatch" ADD CONSTRAINT "sync_dispatch_job_fk" FOREIGN KEY ("owner_id", "connection_id", "job_id") REFERENCES "sync_job"("owner_id", "connection_id", "job_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_effect" ADD CONSTRAINT "sync_effect_unit_fk" FOREIGN KEY ("owner_id", "connection_id", "job_id", "unit_id") REFERENCES "sync_unit"("owner_id", "connection_id", "job_id", "unit_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sync_coverage" ADD CONSTRAINT "sync_coverage_unit_fk" FOREIGN KEY ("owner_id", "connection_id", "job_id", "unit_id") REFERENCES "sync_unit"("owner_id", "connection_id", "job_id", "unit_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Row-local invariants. Progress and transition guards belong to future transactions.
ALTER TABLE sync_connection
    ADD CONSTRAINT sync_connection_auth CHECK (
        auth_generation > 0 AND auth_state IN ('active','blocked','disconnected')
    ),
    ADD CONSTRAINT sync_connection_success CHECK (
        (last_full_success_at IS NULL) = (last_success_scope IS NULL)
        AND octet_length(last_success_scope) = 32
    );

ALTER TABLE sync_selection
    ADD CONSTRAINT sync_selection_refs CHECK (
        octet_length(repository_ref) BETWEEN 1 AND 128
        AND octet_length(installation_ref) BETWEEN 1 AND 128
    ),
    ADD CONSTRAINT sync_selection_grant CHECK (
        grant_state IN ('verified','unknown','denied')
        AND (grant_state <> 'verified' OR verified_at IS NOT NULL)
    );

ALTER TABLE sync_job
    ADD CONSTRAINT sync_job_admission CHECK (
        octet_length(fingerprint) = 32 AND octet_length(scope_hash) = 32
        AND admitted_generation > 0 AND generation >= admitted_generation
        AND kind IN ('initial','incremental','backfill') AND window_start < window_end
    ),
    ADD CONSTRAINT sync_job_state CHECK (
        state IN ('queued','running','waiting','paused','partial','failed','cancelled','completed')
    ),
    ADD CONSTRAINT sync_job_lease CHECK (
        (state = 'running' AND holder IS NOT NULL AND expires_at IS NOT NULL AND fence > 0)
        OR (state <> 'running' AND holder IS NULL AND expires_at IS NULL)
    ),
    ADD CONSTRAINT sync_job_counters CHECK (
        revision >= 0 AND fence >= 0 AND failures BETWEEN 0 AND 3
        AND recovery_round >= 0 AND no_progress_expiries >= 0 AND round_deadline > created_at
    ),
    ADD CONSTRAINT sync_job_error CHECK (
        error_code IN ('transient','quota','exhausted','invalid_input','authorization','delivery','lease_lost')
    );

ALTER TABLE sync_unit
    ADD CONSTRAINT sync_unit_shape CHECK (
        activity_kind IN ('fixture','commit','pull_request','pr_commit')
        AND octet_length(partition_key) BETWEEN 1 AND 128 AND ordinal >= 0
        AND checkpoint_version = 1 AND revision >= 0 AND next_page BETWEEN 0 AND 9007199254740991
        AND (next_cursor IS NULL OR octet_length(next_cursor) BETWEEN 1 AND 2048)
        AND (NOT done OR next_cursor IS NULL)
    ),
    ADD CONSTRAINT sync_unit_fixture_only CHECK (activity_kind = 'fixture'),
    ADD CONSTRAINT sync_unit_fixture_position CHECK (
        next_cursor IS NULL AND safe_through IS NULL AND next_page = revision
        AND next_page BETWEEN 0 AND 4 AND done = (next_page = 4)
    );

ALTER TABLE sync_dispatch
    ADD CONSTRAINT sync_dispatch_shape CHECK (
        sequence_no > 0 AND relay_version >= 0 AND sends >= 0 AND next_attempt_at >= due_at
        AND state IN ('pending','accepted','consumed','superseded')
        AND (state <> 'accepted' OR accepted_at IS NOT NULL)
    ),
    ADD CONSTRAINT sync_dispatch_reservation CHECK (
        (relay_holder IS NULL AND relay_until IS NULL)
        OR (state IN ('pending','accepted') AND relay_holder IS NOT NULL AND relay_until IS NOT NULL)
    );

ALTER TABLE sync_effect ADD CONSTRAINT sync_effect_fixture CHECK (
    ordinal BETWEEN 1 AND 40 AND synthetic_value = ordinal AND effect_key = ordinal::text
    AND page_revision = 1 + (ordinal - 1) / 10
);

ALTER TABLE sync_coverage ADD CONSTRAINT sync_coverage_interval CHECK (
    from_at < until_at AND proven_revision BETWEEN 1 AND 4
);

-- Optional timestamps may be null. Reject PostgreSQL infinity values.
ALTER TABLE sync_connection ADD CONSTRAINT sync_connection_finite CHECK (
    isfinite(last_full_success_at) AND
    isfinite(created_at)
);
ALTER TABLE sync_selection ADD CONSTRAINT sync_selection_finite CHECK (
    isfinite(verified_at) AND
    isfinite(created_at)
);
ALTER TABLE sync_job ADD CONSTRAINT sync_job_finite CHECK (
    isfinite(window_start) AND
    isfinite(window_end) AND
    isfinite(expires_at) AND
    isfinite(retry_floor) AND
    isfinite(round_deadline) AND
    isfinite(created_at)
);
ALTER TABLE sync_unit ADD CONSTRAINT sync_unit_finite CHECK (
    isfinite(safe_through) AND
    isfinite(created_at)
);
ALTER TABLE sync_dispatch ADD CONSTRAINT sync_dispatch_finite CHECK (
    isfinite(due_at) AND
    isfinite(next_attempt_at) AND
    isfinite(accepted_at) AND
    isfinite(relay_until) AND
    isfinite(created_at)
);
ALTER TABLE sync_effect ADD CONSTRAINT sync_effect_finite CHECK (
    isfinite(created_at)
);
ALTER TABLE sync_coverage ADD CONSTRAINT sync_coverage_finite CHECK (
    isfinite(from_at) AND
    isfinite(until_at) AND
    isfinite(created_at)
);

CREATE UNIQUE INDEX sync_job_one_unfinished ON sync_job (owner_id, connection_id)
    WHERE state IN ('queued','running','waiting','paused');
CREATE UNIQUE INDEX sync_selection_one_active ON sync_selection (owner_id, connection_id, repository_ref)
    WHERE selected;
CREATE UNIQUE INDEX sync_dispatch_one_open ON sync_dispatch (owner_id, connection_id, job_id)
    WHERE state IN ('pending','accepted');
CREATE INDEX sync_dispatch_due ON sync_dispatch (next_attempt_at, dispatch_id)
    WHERE state IN ('pending','accepted');
CREATE INDEX sync_job_expired ON sync_job (expires_at, owner_id, connection_id, job_id)
    WHERE state = 'running';

COMMIT;
