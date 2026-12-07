CREATE TABLE deep_bank_revisions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patches jsonb NOT NULL,
    rationale text NOT NULL,
    published_at timestamptz NOT NULL DEFAULT now(),
    published_by uuid REFERENCES accounts ON DELETE SET NULL
);
ALTER TABLE deep_assessments ADD COLUMN bank_revision bigint REFERENCES deep_bank_revisions;
