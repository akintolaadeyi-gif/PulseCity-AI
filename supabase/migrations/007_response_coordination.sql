BEGIN;

CREATE TABLE public.response_directory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation text NOT NULL,
  department text NOT NULL,
  city text NOT NULL,
  recipient_id uuid NOT NULL REFERENCES auth.users(id),
  is_demo boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.case_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL UNIQUE
    REFERENCES public.cases(id) ON DELETE RESTRICT,
  directory_id uuid NOT NULL
    REFERENCES public.response_directory(id),
  recipient_id uuid NOT NULL REFERENCES auth.users(id),
  routed_by uuid NOT NULL REFERENCES auth.users(id),
  instructions text NOT NULL,
  routed_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz,
  completed_at timestamptz
);

CREATE TABLE public.case_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL
    REFERENCES public.cases(id) ON DELETE RESTRICT,
  event_type text NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  note text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.response_directory
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.case_routes
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.case_events
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.response_directory,
  public.case_routes,
  public.case_events
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON
  public.response_directory,
  public.case_routes,
  public.case_events
TO authenticated;

CREATE POLICY staff_read_directory
ON public.response_directory
FOR SELECT TO authenticated
USING (public.is_pulsecity_staff());

CREATE POLICY staff_read_routes
ON public.case_routes
FOR SELECT TO authenticated
USING (public.is_pulsecity_staff());

CREATE POLICY staff_read_case_events
ON public.case_events
FOR SELECT TO authenticated
USING (public.is_pulsecity_staff());

-- Require controlled functions for lifecycle changes.

REVOKE UPDATE, INSERT, DELETE ON public.cases
FROM anon, authenticated;

REVOKE UPDATE, INSERT, DELETE ON public.case_reports
FROM anon, authenticated;


-- Route a reviewed case to an active response officer.

CREATE OR REPLACE FUNCTION public.route_civic_case(
  p_case_id uuid,
  p_directory_id uuid,
  p_instructions text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_case public.cases%ROWTYPE;
  v_directory public.response_directory%ROWTYPE;
  v_route_id uuid;
BEGIN
  IF auth.uid() IS NULL OR
     NOT COALESCE(public.is_pulsecity_staff(), false)
  THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  IF p_instructions IS NULL
     OR char_length(trim(p_instructions)) < 10
     OR char_length(p_instructions) > 2000
  THEN
    RAISE EXCEPTION 'Valid routing instructions required';
  END IF;

  SELECT * INTO v_case
  FROM public.cases
  WHERE id = p_case_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Case not found';
  END IF;

  IF v_case.status <> 'under_review' THEN
    RAISE EXCEPTION 'Case has already been processed';
  END IF;

  IF v_case.priority = 'unassessed' THEN
    RAISE EXCEPTION 'Confirm case priority before routing';
  END IF;

  SELECT * INTO v_directory
  FROM public.response_directory
  WHERE id = p_directory_id
    AND active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active response officer required';
  END IF;

  IF lower(v_directory.city) <> lower(v_case.city) THEN
    RAISE EXCEPTION 'Response city does not match case city';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = v_directory.recipient_id
      AND role IN ('staff', 'admin')
  ) THEN
    RAISE EXCEPTION 'Invalid response officer';
  END IF;

  INSERT INTO public.case_routes (
    case_id,
    directory_id,
    recipient_id,
    routed_by,
    instructions
  )
  VALUES (
    v_case.id,
    v_directory.id,
    v_directory.recipient_id,
    auth.uid(),
    trim(p_instructions)
  )
  RETURNING id INTO v_route_id;

  UPDATE public.cases
  SET status = 'routed', updated_at = now()
  WHERE id = p_case_id;

  INSERT INTO public.case_events (
    case_id, event_type, previous_status,
    new_status, note, actor_id
  )
  VALUES (
    p_case_id, 'case_routed', 'under_review',
    'routed', trim(p_instructions), auth.uid()
  );

  RETURN v_route_id;
END;
$$;


-- Enforce valid case lifecycle transitions.

CREATE OR REPLACE FUNCTION public.advance_civic_case(
  p_case_id uuid,
  p_status text,
  p_note text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_case public.cases%ROWTYPE;
  v_route public.case_routes%ROWTYPE;
  v_expected text;
  v_event_id uuid;
BEGIN
  IF auth.uid() IS NULL OR
     NOT COALESCE(public.is_pulsecity_staff(), false)
  THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  IF p_note IS NULL
     OR char_length(trim(p_note)) < 10
     OR char_length(p_note) > 2000
  THEN
    RAISE EXCEPTION 'Meaningful progress note required';
  END IF;

  SELECT * INTO v_case
  FROM public.cases
  WHERE id = p_case_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Case not found';
  END IF;

  SELECT * INTO v_route
  FROM public.case_routes
  WHERE case_id = p_case_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Case must be routed first';
  END IF;

  v_expected := CASE v_case.status
    WHEN 'routed' THEN 'acknowledged'
    WHEN 'acknowledged' THEN 'in_progress'
    WHEN 'in_progress' THEN 'resolution_reported'
    WHEN 'resolution_reported' THEN 'verified_resolved'
    ELSE NULL
  END;

  IF v_expected IS NULL
     OR p_status IS DISTINCT FROM v_expected
  THEN
    RAISE EXCEPTION 'Invalid lifecycle transition';
  END IF;

  IF p_status = 'verified_resolved' THEN
    IF auth.uid() = v_route.recipient_id THEN
      RAISE EXCEPTION 'Independent staff verification required';
    END IF;
  ELSIF auth.uid() <> v_route.recipient_id THEN
    RAISE EXCEPTION 'Only the assigned officer can update progress';
  END IF;

  UPDATE public.cases
  SET status = p_status, updated_at = now()
  WHERE id = p_case_id;

  IF p_status = 'acknowledged' THEN
    UPDATE public.case_routes
    SET acknowledged_at = now()
    WHERE case_id = p_case_id;
  END IF;

  IF p_status = 'verified_resolved' THEN
    UPDATE public.case_routes
    SET completed_at = now()
    WHERE case_id = p_case_id;
  END IF;

  INSERT INTO public.case_events (
    case_id, event_type, previous_status,
    new_status, note, actor_id
  )
  VALUES (
    p_case_id, p_status, v_case.status,
    p_status, trim(p_note), auth.uid()
  )
  RETURNING id INTO v_event_id;

  RETURN v_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.route_civic_case(
  uuid, uuid, text
) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.advance_civic_case(
  uuid, text, text
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.route_civic_case(
  uuid, uuid, text
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.advance_civic_case(
  uuid, text, text
) TO authenticated;

CREATE INDEX case_routes_recipient_idx
ON public.case_routes (recipient_id, routed_at DESC);

CREATE INDEX case_events_timeline_idx
ON public.case_events (case_id, created_at);

COMMIT;
