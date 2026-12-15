
BEGIN;

-- Determine privileged roles securely.
CREATE OR REPLACE FUNCTION public.is_pulsecity_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role::text IN ('staff', 'admin')
  );
$$;

REVOKE ALL ON FUNCTION public.is_pulsecity_staff()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_pulsecity_staff()
TO authenticated;

-- Remove broad anonymous access.
REVOKE ALL ON TABLE
  public.profiles,
  public.issues,
  public.votes,
  public.comments,
  public.notifications,
  public.status_history,
  public.issue_assignments
FROM anon;

-- Remove unsafe existing policies.
DROP POLICY IF EXISTS "public insert"
ON public.issues;

DROP POLICY IF EXISTS "users can update own issues"
ON public.issues;

DROP POLICY IF EXISTS "authenticated users can insert issues"
ON public.issues;

DROP POLICY IF EXISTS "users can update own profile"
ON public.profiles;

DROP POLICY IF EXISTS "public insert votes"
ON public.votes;

DROP POLICY IF EXISTS "public insert comments"
ON public.comments;

DROP POLICY IF EXISTS "system can insert notifications"
ON public.notifications;

-- Prevent unrestricted client-side profile modifications.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, TRIGGER
ON public.profiles FROM authenticated;

-- Restrict destructive operations.
REVOKE DELETE, TRUNCATE, TRIGGER ON TABLE
  public.issues,
  public.votes,
  public.comments,
  public.notifications,
  public.status_history,
  public.issue_assignments
FROM authenticated;

-- Allow staff to retrieve staff directory information.
CREATE POLICY "staff_directory_read"
ON public.profiles
FOR SELECT TO authenticated
USING (
  public.is_pulsecity_staff()
  AND role::text IN ('staff', 'admin')
);

-- Secure citizen report creation.
CREATE POLICY "secure_issue_insert"
ON public.issues
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND status = 'open'
  AND assigned_staff_id IS NULL
  AND resolved_at IS NULL
  AND votes_up = 0
  AND votes_down = 0
  AND lat BETWEEN -90 AND 90
  AND lng BETWEEN -180 AND 180
);

-- Allow citizens to attach their own photographs.
CREATE POLICY "secure_issue_update"
ON public.issues
FOR UPDATE TO authenticated
USING (
  auth.uid() = user_id
  OR public.is_pulsecity_staff()
)
WITH CHECK (
  auth.uid() = user_id
  OR public.is_pulsecity_staff()
);

-- Restrict sensitive issue modifications.
CREATE OR REPLACE FUNCTION public.guard_issue_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_pulsecity_staff() THEN
    IF (to_jsonb(NEW) - 'photo_url')
       IS DISTINCT FROM
       (to_jsonb(OLD) - 'photo_url') THEN
      RAISE EXCEPTION
        'Citizens may only update their issue photograph';
    END IF;
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Report ownership cannot be changed';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_issue_updates
BEFORE UPDATE ON public.issues
FOR EACH ROW
EXECUTE FUNCTION public.guard_issue_update();

-- Secure voting identity.
CREATE POLICY "secure_vote_insert"
ON public.votes
FOR INSERT TO authenticated
WITH CHECK (
  voter_fingerprint::text = auth.uid()::text
  AND vote_type IN ('up', 'down')
);

REVOKE UPDATE ON public.votes FROM authenticated;

-- Restrict comment creation to authenticated users.
CREATE POLICY "secure_comment_insert"
ON public.comments
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() IS NOT NULL
  AND length(trim(body)) BETWEEN 1 AND 2000
);

REVOKE UPDATE ON public.comments FROM authenticated;

-- Protect notification creation.
CREATE POLICY "secure_notification_insert"
ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (
  public.is_pulsecity_staff()
);

REVOKE UPDATE ON public.notifications FROM authenticated;

GRANT UPDATE (read)
ON public.notifications TO authenticated;

-- Protect issue status history.
REVOKE UPDATE ON public.status_history FROM authenticated;

CREATE POLICY "secure_history_insert"
ON public.status_history
FOR INSERT TO authenticated
WITH CHECK (
  public.is_pulsecity_staff()
  OR (
    status = 'open'
    AND EXISTS (
      SELECT 1 FROM public.issues i
      WHERE i.id = issue_id
      AND i.user_id = auth.uid()
      AND i.status = 'open'
    )
  )
);

-- Extend geographic support.
ALTER TABLE public.issues
ADD COLUMN IF NOT EXISTS city text;

CREATE INDEX IF NOT EXISTS idx_pulsecity_issue_city
ON public.issues(city);

CREATE INDEX IF NOT EXISTS idx_pulsecity_issue_location
ON public.issues(lat, lng);

CREATE INDEX IF NOT EXISTS idx_pulsecity_issue_created
ON public.issues(created_at DESC);

COMMIT;
