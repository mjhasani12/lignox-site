CREATE TABLE deep_assessments (
    order_id uuid PRIMARY KEY REFERENCES deep_orders ON DELETE CASCADE,
    question_model text NOT NULL,
    answers jsonb NOT NULL DEFAULT '{}',
    result jsonb,
    revision integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    CHECK ((result IS NULL) = (completed_at IS NULL))
);
