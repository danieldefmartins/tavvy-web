-- PREPARED ONLY, not run. Lets a signed-in person list their own reviews. Adds one read-only function; changes no data.
BEGIN;
CREATE OR REPLACE FUNCTION public.get_my_place_reviews_v1(p_limit integer DEFAULT 100)
RETURNS TABLE(id uuid,place_id uuid,public_note text,created_at timestamptz,visited_at timestamptz,signals text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT r.id,r.place_id,r.public_note,r.created_at,r.visited_at,
    ARRAY(SELECT i.label FROM public.place_review_signal_taps t JOIN public.review_items i ON i.id=t.signal_id
      WHERE t.review_id=r.id ORDER BY t.intensity DESC,i.label LIMIT 12)
  FROM public.place_reviews r
  WHERE auth.uid() IS NOT NULL AND r.status='live'
    AND (r.auth_user_id=auth.uid() OR (r.user_id=auth.uid() AND public.place_review_auth_author(r.id)=auth.uid()))
  ORDER BY coalesce(r.visited_at,r.created_at) DESC,r.id DESC
  LIMIT greatest(1,least(coalesce(p_limit,100),200))
$$;
REVOKE ALL ON FUNCTION public.get_my_place_reviews_v1(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_place_reviews_v1(integer) TO authenticated;
COMMIT;
