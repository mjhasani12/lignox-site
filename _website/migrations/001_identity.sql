CREATE TABLE accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    verified_at timestamptz,
    role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'super_admin')),
    mfa_secret text,
    mfa_counter bigint NOT NULL DEFAULT -1,
    CHECK (role <> 'super_admin' OR mfa_secret IS NOT NULL)
);
CREATE TABLE sessions (
    token_hash bytea PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_account_idx ON sessions (account_id);
CREATE TABLE identity_tokens (
    token_hash bytea PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    purpose text NOT NULL CHECK (purpose IN ('verify', 'reset')),
    expires_at timestamptz NOT NULL
);
CREATE INDEX identity_token_account_idx ON identity_tokens (account_id, purpose);
CREATE TABLE organizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
    industry text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE memberships (
    account_id uuid REFERENCES accounts ON DELETE CASCADE,
    organization_id uuid REFERENCES organizations ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('owner', 'member')),
    PRIMARY KEY (account_id, organization_id)
);
CREATE TABLE audit_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    actor_id uuid REFERENCES accounts ON DELETE SET NULL,
    event text NOT NULL
);
CREATE TABLE request_limits (
    key text PRIMARY KEY,
    expires_at timestamptz NOT NULL,
    hits integer NOT NULL CHECK (hits > 0)
);
