CREATE TABLE organization_invites (
    token_hash bytea PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organizations ON DELETE CASCADE,
    email text NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (organization_id,email)
);
CREATE TABLE organization_rounds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations ON DELETE CASCADE,
    title text NOT NULL,
    closed_at timestamptz,
    privacy_blocked boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX organization_rounds_org_idx ON organization_rounds (organization_id,created_at DESC);
CREATE TABLE organization_responses (
    round_id uuid NOT NULL REFERENCES organization_rounds ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    scan_id uuid NOT NULL REFERENCES scan_assessments ON DELETE CASCADE,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (round_id, account_id),
    UNIQUE (round_id,scan_id)
);
