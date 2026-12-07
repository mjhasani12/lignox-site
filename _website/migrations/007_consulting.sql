CREATE TABLE consulting_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    scan_id uuid REFERENCES scan_assessments ON DELETE SET NULL,
    topic text NOT NULL,
    customer_note text NOT NULL,
    status text NOT NULL DEFAULT 'new'
        CHECK (status IN ('new','contacted','scheduled','closed','withdrawn')),
    customer_contact_at timestamptz NOT NULL DEFAULT now(),
    permission_version text NOT NULL,
    withdrawn_at timestamptz,
    scheduled_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consulting_owner_idx ON consulting_requests (account_id, created_at DESC);
CREATE INDEX consulting_queue_idx ON consulting_requests (status, created_at)
    WHERE withdrawn_at IS NULL;
CREATE TABLE consulting_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id uuid NOT NULL REFERENCES consulting_requests ON DELETE CASCADE,
    actor_id uuid REFERENCES accounts ON DELETE SET NULL,
    state text NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now()
);
