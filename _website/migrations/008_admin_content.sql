ALTER TABLE accounts ADD COLUMN suspended_at timestamptz;
CREATE TABLE website_content (
    slug text PRIMARY KEY,
    title text NOT NULL,
    body text NOT NULL,
    kind text NOT NULL CHECK (kind IN ('article','notice','service','faq','roadmap')),
    state text NOT NULL CHECK (state IN ('draft','published')),
    revision integer NOT NULL CHECK (revision > 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    CHECK ((state='published') = (published_at IS NOT NULL))
);
CREATE INDEX website_content_state_idx ON website_content (state, updated_at DESC);
