ALTER TABLE scan_assessments
ADD COLUMN organization_id uuid REFERENCES organizations ON DELETE SET NULL;
CREATE INDEX scan_history_org_idx ON scan_assessments
    (account_id,organization_id,fingerprint,completed_at) WHERE completed_at IS NOT NULL;
CREATE TABLE market_consents (
    scan_id uuid PRIMARY KEY REFERENCES scan_assessments ON DELETE CASCADE,
    granted_at timestamptz NOT NULL DEFAULT now(),
    withdrawn_at timestamptz,
    version text NOT NULL
);
CREATE TABLE market_releases (
    quarter date PRIMARY KEY,
    published_at timestamptz NOT NULL DEFAULT now(),
    withheld_at timestamptz,
    groups jsonb NOT NULL
);
