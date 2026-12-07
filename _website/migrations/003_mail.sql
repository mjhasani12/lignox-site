CREATE TABLE mail_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL CHECK (kind IN ('verify','reset','scan_report')),
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    assessment_id uuid REFERENCES scan_assessments ON DELETE CASCADE,
    encrypted_body bytea,
    state text NOT NULL DEFAULT 'queued'
        CHECK (state IN ('queued','sending','sent','failed','expired')),
    attempts integer NOT NULL DEFAULT 0,
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    lease uuid,
    CHECK ((kind='scan_report') = (assessment_id IS NOT NULL))
);
CREATE INDEX mail_jobs_pending ON mail_jobs (next_attempt_at)
    WHERE state IN ('queued','sending');
CREATE INDEX mail_jobs_account ON mail_jobs (account_id, created_at DESC);
CREATE UNIQUE INDEX mail_jobs_report_active ON mail_jobs (account_id, assessment_id)
    WHERE kind='scan_report' AND state IN ('queued','sending');
