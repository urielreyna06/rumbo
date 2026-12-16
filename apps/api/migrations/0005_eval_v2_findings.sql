ALTER TABLE finding ADD COLUMN IF NOT EXISTS summary text;
ALTER TABLE finding ADD COLUMN IF NOT EXISTS applied_in_version_id uuid REFERENCES cv_version(id) ON DELETE SET NULL;
ALTER TABLE finding ADD COLUMN IF NOT EXISTS quote_verified boolean NOT NULL DEFAULT true;
UPDATE finding SET summary = left(problem, 90) WHERE summary IS NULL;
ALTER TABLE ats_evaluation ADD COLUMN IF NOT EXISTS analysis_mode text NOT NULL DEFAULT 'ai';
