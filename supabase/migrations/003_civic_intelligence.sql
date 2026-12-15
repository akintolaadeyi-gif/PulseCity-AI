
BEGIN;

CREATE TABLE public.report_ai_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id uuid NOT NULL
    REFERENCES public.issues(id) ON DELETE CASCADE,
  model text NOT NULL,
  schema_version text NOT NULL DEFAULT '1.0',
  analysis jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  summary text NOT NULL,
  city text NOT NULL,
  category text NOT NULL,
  priority text NOT NULL DEFAULT 'unassessed'
    CHECK (
      priority IN (
        'urgent', 'high', 'medium',
        'routine', 'unassessed'
      )
    ),
  priority_reason text,
  status text NOT NULL DEFAULT 'under_review'
    CHECK (
      status IN (
        'under_review',
        'routed',
        'acknowledged',
        'in_progress',
        'resolution_reported',
        'verified_resolved'
      )
    ),
  lat double precision,
  lng double precision,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.case_reports (
  case_id uuid NOT NULL
    REFERENCES public.cases(id) ON DELETE CASCADE,
  issue_id uuid NOT NULL
    REFERENCES public.issues(id) ON DELETE RESTRICT,
  relationship text NOT NULL
    CHECK (
      relationship IN (
        'primary',
        'possible_duplicate',
        'related_concern'
      )
    ),
  explanation text,
  confirmed_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (case_id, issue_id)
);

ALTER TABLE public.report_ai_analyses
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cases
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.case_reports
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.report_ai_analyses,
  public.cases,
  public.case_reports
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.report_ai_analyses,
  public.cases,
  public.case_reports
TO authenticated;

GRANT INSERT ON TABLE
  public.cases,
  public.case_reports
TO authenticated;

CREATE POLICY "read_authorized_analyses"
ON public.report_ai_analyses
FOR SELECT TO authenticated
USING (
  public.is_pulsecity_staff()
  OR EXISTS (
    SELECT 1 FROM public.issues i
    WHERE i.id = issue_id
    AND i.user_id = auth.uid()
  )
);

CREATE POLICY "read_cases"
ON public.cases
FOR SELECT TO authenticated
USING (
  public.is_pulsecity_staff()
  OR EXISTS (
    SELECT 1
    FROM public.case_reports cr
    JOIN public.issues i ON i.id = cr.issue_id
    WHERE cr.case_id = cases.id
    AND i.user_id = auth.uid()
  )
);

CREATE POLICY "staff_create_cases"
ON public.cases
FOR INSERT TO authenticated
WITH CHECK (
  public.is_pulsecity_staff()
  AND created_by = auth.uid()
  AND status = 'under_review'
);

CREATE POLICY "read_case_reports"
ON public.case_reports
FOR SELECT TO authenticated
USING (
  public.is_pulsecity_staff()
  OR EXISTS (
    SELECT 1 FROM public.issues i
    WHERE i.id = issue_id
    AND i.user_id = auth.uid()
  )
);

CREATE POLICY "staff_link_reports"
ON public.case_reports
FOR INSERT TO authenticated
WITH CHECK (
  public.is_pulsecity_staff()
  AND confirmed_by = auth.uid()
);

CREATE INDEX idx_report_ai_issue
ON public.report_ai_analyses(issue_id);

CREATE INDEX idx_cases_priority
ON public.cases(priority);

CREATE INDEX idx_cases_city_status
ON public.cases(city, status);

CREATE INDEX idx_case_reports_issue
ON public.case_reports(issue_id);

-- Server-enforced daily AI request budget.
CREATE TABLE public.ai_usage (
  user_id uuid REFERENCES auth.users(id)
    ON DELETE CASCADE,
  usage_day date NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, usage_day)
);

ALTER TABLE public.ai_usage
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ai_usage FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_ai_quota()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  used integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.ai_usage (
    user_id, usage_day, request_count
  )
  VALUES (
    auth.uid(), CURRENT_DATE, 1
  )
  ON CONFLICT (user_id, usage_day)
  DO UPDATE
  SET request_count = ai_usage.request_count + 1
  WHERE ai_usage.request_count < 20
  RETURNING request_count INTO used;

  RETURN used IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_quota()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.consume_ai_quota()
TO authenticated;

COMMIT;
