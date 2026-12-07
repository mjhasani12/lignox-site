CREATE TABLE erasure_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid REFERENCES accounts ON DELETE SET NULL,
    state text NOT NULL DEFAULT 'pending'
        CHECK (state IN ('pending','withdrawn','approved')),
    created_at timestamptz NOT NULL DEFAULT now(),
    resolved_at timestamptz,
    CHECK ((state='pending') = (resolved_at IS NULL))
);
CREATE UNIQUE INDEX erasure_account_pending ON erasure_requests (account_id)
    WHERE state='pending';
