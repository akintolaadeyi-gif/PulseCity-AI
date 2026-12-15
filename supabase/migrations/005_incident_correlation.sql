CREATE OR REPLACE FUNCTION public.create_correlated_case(
  p_primary_id uuid,
  p_related_ids uuid[],
  p_relationships text[],
  p_explanations text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_primary public.issues%ROWTYPE;
  v_related public.issues%ROWTYPE;
  v_case_id uuid;
  v_index integer;
BEGIN
  IF auth.uid() IS NULL OR
     NOT COALESCE(public.is_pulsecity_staff(), false)
  THEN
    RAISE EXCEPTION 'Staff permission required';
  END IF;

  IF COALESCE(cardinality(p_related_ids), 0) < 1
     OR cardinality(p_related_ids) > 20
  THEN
    RAISE EXCEPTION 'Select between 1 and 20 related reports';
  END IF;

  IF cardinality(p_related_ids)
       IS DISTINCT FROM cardinality(p_relationships)
     OR cardinality(p_related_ids)
       IS DISTINCT FROM cardinality(p_explanations)
  THEN
    RAISE EXCEPTION 'Invalid relationship data';
  END IF;

  SELECT *
  INTO v_primary
  FROM public.issues
  WHERE id = p_primary_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Primary report not found';
  END IF;

  IF v_primary.status IN ('completed', 'resolved') THEN
    RAISE EXCEPTION 'Primary report is closed';
  END IF;

  IF p_primary_id = ANY(p_related_ids) THEN
    RAISE EXCEPTION 'A report cannot link to itself';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.case_reports
    WHERE issue_id = p_primary_id
      AND relationship = 'primary'
  ) THEN
    RAISE EXCEPTION 'Primary report already has a case';
  END IF;

  INSERT INTO public.cases (
    title,
    summary,
    city,
    category,
    priority,
    status,
    lat,
    lng,
    created_by
  )
  VALUES (
    v_primary.title,
    'Staff-confirmed grouping of potentially related civic reports. Further investigation required.',
    COALESCE(v_primary.city, 'Unspecified'),
    v_primary.category,
    'unassessed',
    'under_review',
    v_primary.lat,
    v_primary.lng,
    auth.uid()
  )
  RETURNING id INTO v_case_id;

  INSERT INTO public.case_reports (
    case_id,
    issue_id,
    relationship,
    explanation,
    confirmed_by
  )
  VALUES (
    v_case_id,
    p_primary_id,
    'primary',
    'Primary report selected by authorised staff',
    auth.uid()
  );

  FOR v_index IN 1..cardinality(p_related_ids)
  LOOP
    SELECT *
    INTO v_related
    FROM public.issues
    WHERE id = p_related_ids[v_index];

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Related report not found';
    END IF;

    IF v_related.status IN ('completed', 'resolved') THEN
      RAISE EXCEPTION 'Related report is closed';
    END IF;

    IF v_primary.city IS NOT NULL
       AND v_related.city IS NOT NULL
       AND v_primary.city <> v_related.city
    THEN
      RAISE EXCEPTION 'Reports belong to different cities';
    END IF;

    IF p_relationships[v_index] IS NULL
       OR p_relationships[v_index] NOT IN (
         'possible_duplicate',
         'related_concern'
       )
    THEN
      RAISE EXCEPTION 'Invalid relationship';
    END IF;

    INSERT INTO public.case_reports (
      case_id,
      issue_id,
      relationship,
      explanation,
      confirmed_by
    )
    VALUES (
      v_case_id,
      p_related_ids[v_index],
      p_relationships[v_index],
      p_explanations[v_index],
      auth.uid()
    );
  END LOOP;

  RETURN v_case_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_correlated_case(
  uuid, uuid[], text[], text[]
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_correlated_case(
  uuid, uuid[], text[], text[]
) TO authenticated;

CREATE UNIQUE INDEX IF NOT EXISTS
  case_reports_unique_primary
ON public.case_reports (issue_id)
WHERE relationship = 'primary';
