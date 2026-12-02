CREATE TABLE IF NOT EXISTS interview_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES application(id) ON DELETE CASCADE,
  job_id uuid REFERENCES job(id) ON DELETE SET NULL,
  cv_version_id uuid REFERENCES cv_version(id) ON DELETE SET NULL,
  language text NOT NULL CHECK (language IN ('es', 'en')),
  questions_json jsonb NOT NULL,
  turns_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
