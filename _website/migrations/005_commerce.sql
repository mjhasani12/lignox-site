CREATE TABLE deep_tariff (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    rial bigint NOT NULL CHECK (rial BETWEEN 1 AND 1000000000000),
    instructions text NOT NULL CHECK (length(instructions) BETWEEN 1 AND 1500),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deep_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    scan_id uuid NOT NULL REFERENCES scan_assessments ON DELETE CASCADE,
    rial bigint NOT NULL CHECK (rial > 0),
    instructions text NOT NULL,
    status text NOT NULL DEFAULT 'awaiting_receipt'
        CHECK (status IN ('awaiting_receipt','review','rejected','approved','activated')),
    receipt bytea,
    receipt_at timestamptz,
    review_note text,
    reviewed_at timestamptz,
    reviewed_by uuid REFERENCES accounts ON DELETE SET NULL,
    activation_hash bytea UNIQUE,
    activation_expires timestamptz,
    activated_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (account_id, scan_id)
);
CREATE INDEX deep_orders_review_idx ON deep_orders (status, created_at);
