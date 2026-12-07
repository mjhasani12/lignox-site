CREATE TABLE scan_assessments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid REFERENCES accounts ON DELETE CASCADE,
    guest_hash bytea,
    intake jsonb NOT NULL,
    answers jsonb NOT NULL DEFAULT '{}',
    result jsonb,
    fingerprint text NOT NULL,
    revision integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    CHECK ((account_id IS NULL) <> (guest_hash IS NULL)),
    CHECK ((result IS NULL) = (completed_at IS NULL))
);
CREATE INDEX scan_account_idx ON scan_assessments (account_id, created_at DESC);
CREATE INDEX scan_guest_idx ON scan_assessments (guest_hash);
