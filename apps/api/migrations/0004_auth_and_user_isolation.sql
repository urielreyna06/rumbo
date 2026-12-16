CREATE TABLE IF NOT EXISTS user_profile (
  user_id text PRIMARY KEY, display_name text NOT NULL,
  stage text NOT NULL CHECK (stage IN ('estudiante','egresado','junior','cambio')),
  target_role text NOT NULL, modalities text[] NOT NULL, location text NOT NULL,
  onboarding_completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cv_document ADD COLUMN IF NOT EXISTS user_id text;
UPDATE cv_document SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE cv_document ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS cv_document_user_id_idx ON cv_document (user_id);
ALTER TABLE cv_version ADD COLUMN IF NOT EXISTS user_id text;
UPDATE cv_version SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE cv_version ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS cv_version_user_id_idx ON cv_version (user_id);
ALTER TABLE ats_evaluation ADD COLUMN IF NOT EXISTS user_id text;
UPDATE ats_evaluation SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE ats_evaluation ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS ats_evaluation_user_id_idx ON ats_evaluation (user_id);
ALTER TABLE finding ADD COLUMN IF NOT EXISTS user_id text;
UPDATE finding SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE finding ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS finding_user_id_idx ON finding (user_id);
ALTER TABLE job_match ADD COLUMN IF NOT EXISTS user_id text;
UPDATE job_match SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE job_match ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS job_match_user_id_idx ON job_match (user_id);
ALTER TABLE application ADD COLUMN IF NOT EXISTS user_id text;
UPDATE application SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE application ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS application_user_id_idx ON application (user_id);
ALTER TABLE application_event ADD COLUMN IF NOT EXISTS user_id text;
UPDATE application_event SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE application_event ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS application_event_user_id_idx ON application_event (user_id);
ALTER TABLE crawl_run ADD COLUMN IF NOT EXISTS user_id text;
UPDATE crawl_run SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE crawl_run ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS crawl_run_user_id_idx ON crawl_run (user_id);
ALTER TABLE ai_call ADD COLUMN IF NOT EXISTS user_id text;
UPDATE ai_call SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE ai_call ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS ai_call_user_id_idx ON ai_call (user_id);
ALTER TABLE interview_session ADD COLUMN IF NOT EXISTS user_id text;
UPDATE interview_session SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE interview_session ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS interview_session_user_id_idx ON interview_session (user_id);
ALTER TABLE saved_search ADD COLUMN IF NOT EXISTS user_id text;
UPDATE saved_search SET user_id = 'local' WHERE user_id IS NULL;
ALTER TABLE saved_search ALTER COLUMN user_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS saved_search_user_id_idx ON saved_search (user_id);
