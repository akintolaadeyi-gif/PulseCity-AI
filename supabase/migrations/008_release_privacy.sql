BEGIN;

ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS regional_report_privacy
ON public.issues;

CREATE POLICY regional_report_privacy
ON public.issues AS RESTRICTIVE
FOR SELECT TO authenticated
USING (
    public.is_pulsecity_staff()
    OR user_id = auth.uid()
    OR id IN (
        '21b6cff3-723e-4f5a-982d-9d58ea7270a6',
        '7f1760c4-ab27-4391-89e1-4866dc8cf312',
        'b13f0ce9-8737-419e-a41b-b8b3a223a447',
        '697e96cc-2d35-4e18-a328-029657cb7c5d'
    )
);

DROP POLICY IF EXISTS restricted_comment_visibility
ON public.comments;

CREATE POLICY restricted_comment_visibility
ON public.comments AS RESTRICTIVE
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.issues i
        WHERE i.id = comments.issue_id
    )
);

DROP POLICY IF EXISTS restricted_assignment_visibility
ON public.issue_assignments;

CREATE POLICY restricted_assignment_visibility
ON public.issue_assignments AS RESTRICTIVE
FOR SELECT TO authenticated
USING (public.is_pulsecity_staff());

UPDATE storage.buckets
SET public = false
WHERE id = 'issue-photos';

DROP POLICY IF EXISTS secure_issue_photo_read
ON storage.objects;

CREATE POLICY secure_issue_photo_read
ON storage.objects
FOR SELECT TO authenticated
USING (
    bucket_id = 'issue-photos'
    AND EXISTS (
        SELECT 1 FROM public.issues i
        WHERE i.id::text = split_part(name, '/', 1)
        AND (
            i.user_id = auth.uid()
            OR public.is_pulsecity_staff()
        )
    )
);

DROP POLICY IF EXISTS restrict_issue_photo_read
ON storage.objects;

CREATE POLICY restrict_issue_photo_read
ON storage.objects AS RESTRICTIVE
FOR SELECT TO public
USING (
    bucket_id <> 'issue-photos'
    OR (
        auth.uid() IS NOT NULL
        AND EXISTS (
            SELECT 1 FROM public.issues i
            WHERE i.id::text = split_part(name, '/', 1)
            AND (
                i.user_id = auth.uid()
                OR public.is_pulsecity_staff()
            )
        )
    )
);

DROP POLICY IF EXISTS secure_issue_photo_upload
ON storage.objects;

CREATE POLICY secure_issue_photo_upload
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'issue-photos'
    AND EXISTS (
        SELECT 1 FROM public.issues i
        WHERE i.id::text = split_part(name, '/', 1)
        AND i.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS restrict_issue_photo_upload
ON storage.objects;

CREATE POLICY restrict_issue_photo_upload
ON storage.objects AS RESTRICTIVE
FOR INSERT TO public
WITH CHECK (
    bucket_id <> 'issue-photos'
    OR (
        auth.uid() IS NOT NULL
        AND EXISTS (
            SELECT 1 FROM public.issues i
            WHERE i.id::text = split_part(name, '/', 1)
            AND i.user_id = auth.uid()
        )
    )
);

COMMIT;
