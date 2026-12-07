ALTER TABLE mail_jobs ADD COLUMN order_id uuid REFERENCES deep_orders ON DELETE CASCADE;
ALTER TABLE mail_jobs DROP CONSTRAINT mail_jobs_kind_check;
ALTER TABLE mail_jobs ADD CHECK (kind IN ('verify','reset','scan_report','deep_activation'));
ALTER TABLE mail_jobs ADD CHECK ((kind='deep_activation') = (order_id IS NOT NULL));
