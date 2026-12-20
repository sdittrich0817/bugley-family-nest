-- Atomic, service-only book conversion and chapter creation for Bugley's Studio.
-- Adds two functions only. No tables, columns, policies, table grants or existing rows are changed.
-- Each function locks the owned row, checks it, then makes both writes in one transaction: either both happen or neither does.
-- SECURITY INVOKER: the caller's own rights apply. Only service_role may execute; server code calls them after its ownership and plan checks.

CREATE FUNCTION public.studio_book_from_creation(_parent uuid, _child uuid, _creation uuid, _seen timestamptz, _book uuid, _details jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE c public.studio_creations;
BEGIN
  IF _parent IS NULL OR _child IS NULL OR _creation IS NULL OR _seen IS NULL OR _book IS NULL OR _details IS NULL THEN
    RAISE EXCEPTION 'studio_book_from_creation: missing input';
  END IF;
  SELECT * INTO c FROM public.studio_creations
    WHERE id = _creation AND parent_id = _parent AND child_id = _child AND kind IN ('story','comic') AND deleted_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'studio_book_from_creation: creation not found'; END IF;
  -- Asked again (retry, second tap, other window): the book that already exists is the answer.
  IF c.details->>'bookId' IS NOT NULL THEN RETURN jsonb_build_object('status','existing','bookId',c.details->>'bookId'); END IF;
  IF c.details->>'paintState' = 'painting' OR c.details->>'upgradeState' = 'painting' THEN RETURN jsonb_build_object('status','busy'); END IF;
  IF c.updated_at <> _seen THEN RETURN jsonb_build_object('status','stale'); END IF;
  IF jsonb_typeof(_details) <> 'object' OR _details->>'format' IS DISTINCT FROM c.kind
     OR _details->'chapterIds' IS DISTINCT FROM jsonb_build_array(_creation::text) THEN
    RAISE EXCEPTION 'studio_book_from_creation: invalid book';
  END IF;
  -- The creation gains only its book link, shelf name and place; its words, art and locks are not touched.
  UPDATE public.studio_creations
    SET details = jsonb_set(coalesce(c.details,'{}'::jsonb), '{bookId}', to_jsonb(_book::text)),
        project = c.title, position = 1,
        updated_at = greatest(clock_timestamp(), c.updated_at + interval '1 millisecond')
    WHERE id = c.id;
  INSERT INTO public.studio_creations(id, parent_id, child_id, kind, title, project, position, style_key, images, details)
    VALUES (_book, _parent, _child, 'book', c.title, c.title, 0, _details->>'styleKey',
            CASE WHEN _details->>'cover' IS NULL THEN '{}'::text[] ELSE ARRAY[_details->>'cover'] END, _details);
  RETURN jsonb_build_object('status','created','bookId',_book::text);
END $$;

CREATE FUNCTION public.studio_start_chapter(_parent uuid, _child uuid, _book uuid, _seen timestamptz, _chapter uuid, _title text, _chapter_details jsonb, _book_details jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE b public.studio_creations; c public.studio_creations; stamp timestamptz;
BEGIN
  IF _parent IS NULL OR _child IS NULL OR _book IS NULL OR _seen IS NULL OR _chapter IS NULL OR _chapter_details IS NULL OR _book_details IS NULL THEN
    RAISE EXCEPTION 'studio_start_chapter: missing input';
  END IF;
  SELECT * INTO b FROM public.studio_creations
    WHERE id = _book AND parent_id = _parent AND child_id = _child AND kind = 'book' AND deleted_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'studio_start_chapter: book not found'; END IF;
  SELECT * INTO c FROM public.studio_creations WHERE id = _chapter;
  IF FOUND THEN
    -- The same request again: the chapter it already made, and only that, is the answer.
    IF c.parent_id = _parent AND c.child_id = _child AND c.deleted_at IS NULL AND c.kind = b.details->>'format'
       AND c.details->>'bookId' = _book::text AND coalesce(b.details->'chapterIds','[]'::jsonb) ? _chapter::text THEN
      RETURN jsonb_build_object('status','existing','chapterId',_chapter::text);
    END IF;
    RAISE EXCEPTION 'studio_start_chapter: chapter id in use';
  END IF;
  IF b.updated_at <> _seen THEN RETURN jsonb_build_object('status','stale'); END IF;
  -- The new book record must be the locked book plus exactly this one chapter at the end, in the same kind and look.
  IF jsonb_typeof(_book_details) <> 'object' OR jsonb_typeof(_chapter_details) <> 'object'
     OR coalesce(b.details->>'format','') NOT IN ('story','comic')
     OR _book_details->>'format' IS DISTINCT FROM b.details->>'format'
     OR _book_details->>'styleKey' IS DISTINCT FROM b.details->>'styleKey'
     OR _book_details->'chapterIds' IS DISTINCT FROM coalesce(b.details->'chapterIds','[]'::jsonb) || to_jsonb(_chapter::text)
     OR _chapter_details->>'bookId' IS DISTINCT FROM _book::text THEN
    RAISE EXCEPTION 'studio_start_chapter: invalid chapter';
  END IF;
  UPDATE public.studio_creations
    SET details = _book_details, updated_at = greatest(clock_timestamp(), b.updated_at + interval '1 millisecond')
    WHERE id = b.id RETURNING updated_at INTO stamp;
  INSERT INTO public.studio_creations(id, parent_id, child_id, kind, title, body, project, position, style_key, details)
    VALUES (_chapter, _parent, _child, b.details->>'format', _title, '', b.title,
            jsonb_array_length(_book_details->'chapterIds'), b.details->>'styleKey', _chapter_details);
  RETURN jsonb_build_object('status','created','chapterId',_chapter::text,'bookUpdatedAt',stamp);
END $$;

REVOKE ALL ON FUNCTION public.studio_book_from_creation(uuid,uuid,uuid,timestamptz,uuid,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.studio_start_chapter(uuid,uuid,uuid,timestamptz,uuid,text,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.studio_book_from_creation(uuid,uuid,uuid,timestamptz,uuid,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.studio_start_chapter(uuid,uuid,uuid,timestamptz,uuid,text,jsonb,jsonb) TO service_role;
