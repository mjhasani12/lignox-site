ALTER TABLE scan_assessments
ADD COLUMN display_number bigint GENERATED ALWAYS AS IDENTITY;
ALTER TABLE scan_assessments ADD UNIQUE (display_number);
