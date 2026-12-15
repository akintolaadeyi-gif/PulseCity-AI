BEGIN;

-- Automatically initialise citizen profiles.

CREATE OR REPLACE FUNCTION public.handle_pulsecity_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'citizen')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_pulsecity_new_user()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS pulsecity_create_user_profile
ON auth.users;

CREATE TRIGGER pulsecity_create_user_profile
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_pulsecity_new_user();

INSERT INTO public.profiles (id, email, role)
SELECT u.id, u.email, 'citizen'
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1
  FROM public.profiles p
  WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;


-- Protect AI assessment records.

REVOKE ALL ON public.report_ai_analyses
FROM anon, authenticated;

GRANT SELECT ON public.report_ai_analyses
TO authenticated;

GRANT SELECT, INSERT ON public.report_ai_analyses
TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS
  unique_initial_report_assessment
ON public.report_ai_analyses (issue_id);


-- Preserve case priority changes.

CREATE TABLE IF NOT EXISTS public.case_priority_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL
    REFERENCES public.cases(id) ON DELETE RESTRICT,
  previous_priority text NOT NULL,
  new_priority text NOT NULL,
  reason text NOT NULL,
  changed_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.case_priority_history
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.case_priority_history
FROM anon, authenticated;

GRANT SELECT ON public.case_priority_history
TO authenticated;

DROP POLICY IF EXISTS staff_read_priority_history
ON public.case_priority_history;

CREATE POLICY staff_read_priority_history
ON public.case_priority_history
FOR SELECT
TO authenticated
USING (public.is_pulsecity_staff());


-- Force priority changes through an audited RPC.

REVOKE UPDATE ON public.cases
FROM authenticated, anon;

CREATE OR REPLACE FUNCTION public.set_case_priority(
  p_case_id uuid,
  p_priority text,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_previous text;
  v_status text;
  v_history_id uuid;
BEGIN
  IF auth.uid() IS NULL OR
     NOT COALESCE(public.is_pulsecity_staff(), false)
  THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  IF p_priority IS NULL OR p_priority NOT IN (
    'urgent', 'high', 'medium',
    'routine', 'unassessed'
  ) THEN
    RAISE EXCEPTION 'Invalid priority';
  END IF;

  IF p_reason IS NULL
     OR char_length(trim(p_reason)) < 10
     OR char_length(p_reason) > 1000
  THEN
    RAISE EXCEPTION 'Provide a meaningful priority justification';
  END IF;

  SELECT priority, status
  INTO v_previous, v_status
  FROM public.cases
  WHERE id = p_case_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Case not found';
  END IF;

  IF v_status = 'verified_resolved' THEN
    RAISE EXCEPTION 'Resolved case cannot be reprioritised';
  END IF;

  UPDATE public.cases
  SET
    priority = p_priority,
    priority_reason = trim(p_reason),
    updated_at = now()
  WHERE id = p_case_id;

  INSERT INTO public.case_priority_history (
    case_id,
    previous_priority,
    new_priority,
    reason,
    changed_by
  )
  VALUES (
    p_case_id,
    v_previous,
    p_priority,
    trim(p_reason),
    auth.uid()
  )
  RETURNING id INTO v_history_id;

  RETURN v_history_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_case_priority(
  uuid, text, text
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.set_case_priority(
  uuid, text, text
) TO authenticated;

CREATE INDEX IF NOT EXISTS cases_review_queue_idx
ON public.cases (status, priority, created_at);

CREATE INDEX IF NOT EXISTS case_priority_history_lookup_idx
ON public.case_priority_history (case_id, created_at);

COMMIT;
