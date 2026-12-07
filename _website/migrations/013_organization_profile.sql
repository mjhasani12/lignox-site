ALTER TABLE organizations ADD COLUMN profile jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE organizations ADD COLUMN revision integer NOT NULL DEFAULT 0;
ALTER TABLE organizations ADD CHECK (jsonb_typeof(profile)='object');
