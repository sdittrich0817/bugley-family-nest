-- Rollback-only checks for the atomic book functions (studio_book_from_creation, studio_start_chapter).
-- Everything runs in one transaction that always ends in an error, so nothing is kept: no made-up child, creation or history row survives.
-- Made-up ids only (no account is created or read). A passing run ends with "ROLLBACK_ONLY_OK"; any other ending is a failure.
DO $t$
DECLARE
  P  uuid := '00000000-0000-4000-a000-0000000f00a1'; K  uuid := '00000000-0000-4000-a000-0000000f00c1';
  P2 uuid := '00000000-0000-4000-a000-0000000f00a2'; K2 uuid := '00000000-0000-4000-a000-0000000f00c2';
  C1 uuid := '00000000-0000-4000-a000-0000000f0101'; C2 uuid := '00000000-0000-4000-a000-0000000f0102'; FOREIGN_ROW uuid := '00000000-0000-4000-a000-0000000f0103';
  B1 uuid := '00000000-0000-4000-a000-0000000f0201'; B_OTHER uuid := '00000000-0000-4000-a000-0000000f0202';
  CH2 uuid := '00000000-0000-4000-a000-0000000f0302'; CH3 uuid := '00000000-0000-4000-a000-0000000f0303'; CH4 uuid := '00000000-0000-4000-a000-0000000f0304';
  T0 timestamptz := '2026-12-01 10:00:00.123456+00';
  comic jsonb := '{"genre":"Adventure","styleKey":"cartoon","characterIds":[],"finished":true,"cover":"synthetic/cover.png","modelLock":{"model":"synthetic"},"castSnapshot":[{"id":"x","dna":"frozen fox"}],"pages":[{"panels":[{"description":"Pip unrols a crinkly map  by the river.","image":"synthetic/p1.png"}]}]}';
  book jsonb; book2 jsonb; chap jsonb; r jsonb; row0 public.studio_creations; row1 public.studio_creations; bk public.studio_creations;
  n0 bigint; h0 text; n1 bigint; h1 text; hist0 bigint; seen timestamptz; checks int := 0; msg text;
BEGIN
  SELECT count(*), md5(coalesce(string_agg(id::text||updated_at::text||md5(coalesce(details::text,''))||title||coalesce(project,'')||position::text, '' ORDER BY id),'')) INTO n0, h0 FROM public.studio_creations;
  SELECT count(*) INTO hist0 FROM public.studio_project_history;

  -- Made-up ids only: inside this transaction the creations' child link is set aside so no child or account row is needed.
  -- The final error rolls this back with everything else, so the link is exactly as before afterwards (checked separately after each run).
  EXECUTE 'ALTER TABLE public.studio_creations DROP CONSTRAINT studio_creations_child_id_fkey';
  INSERT INTO public.studio_creations(id,parent_id,child_id,kind,title,body,style_key,images,details,updated_at) VALUES
    (C1,P,K,'comic','Pip and the Map','', 'cartoon', ARRAY['synthetic/p1.png'], comic, T0),
    (C2,P,K,'comic','Second Comic','', 'cartoon', '{}', comic, T0),
    (FOREIGN_ROW,P2,K2,'comic','Theirs','', 'cartoon', '{}', comic || jsonb_build_object('bookId',B1::text), T0);
  SELECT * INTO row0 FROM public.studio_creations WHERE id = C1;
  book := jsonb_build_object('format','comic','genre','Adventure','styleKey','cartoon','characterIds','[]'::jsonb,'modelLock',comic->'modelLock','chapterIds',jsonb_build_array(C1::text),'cover',comic->'cover','absorbed','[]'::jsonb);

  -- 1. Access: only the service role may run them; they run with the caller's own rights.
  ASSERT NOT has_function_privilege('anon','public.studio_book_from_creation(uuid,uuid,uuid,timestamptz,uuid,jsonb)','execute'), 'anon must not run book conversion';
  ASSERT NOT has_function_privilege('authenticated','public.studio_book_from_creation(uuid,uuid,uuid,timestamptz,uuid,jsonb)','execute'), 'signed-in users must not run book conversion';
  ASSERT NOT has_function_privilege('anon','public.studio_start_chapter(uuid,uuid,uuid,timestamptz,uuid,text,jsonb,jsonb)','execute'), 'anon must not run chapter start';
  ASSERT NOT has_function_privilege('authenticated','public.studio_start_chapter(uuid,uuid,uuid,timestamptz,uuid,text,jsonb,jsonb)','execute'), 'signed-in users must not run chapter start';
  ASSERT has_function_privilege('service_role','public.studio_book_from_creation(uuid,uuid,uuid,timestamptz,uuid,jsonb)','execute') AND has_function_privilege('service_role','public.studio_start_chapter(uuid,uuid,uuid,timestamptz,uuid,text,jsonb,jsonb)','execute'), 'service role runs both';
  ASSERT (SELECT bool_and(NOT prosecdef) AND count(*) = 2 FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('studio_book_from_creation','studio_start_chapter')), 'both run with caller rights, one version each';
  checks := checks + 6;
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM public.studio_book_from_creation(P,K,C1,T0,B1,book); RAISE EXCEPTION 'signed-in user ran book conversion';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,T0,CH2,'x','{}'::jsonb,'{}'::jsonb); RAISE EXCEPTION 'signed-in user ran chapter start';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
  SET LOCAL ROLE anon;
  BEGIN PERFORM public.studio_book_from_creation(P,K,C1,T0,B1,book); RAISE EXCEPTION 'anon ran book conversion';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
  checks := checks + 3;

  -- From here every call runs as the service role, as server code does.
  SET LOCAL ROLE service_role;

  -- 2. Isolation: another family, or the wrong child, cannot convert this creation.
  BEGIN PERFORM public.studio_book_from_creation(P2,K2,C1,T0,B1,book); RAISE EXCEPTION 'other family converted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%creation not found%' THEN RAISE; END IF; END;
  BEGIN PERFORM public.studio_book_from_creation(P,K2,C1,T0,B1,book); RAISE EXCEPTION 'wrong child converted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%creation not found%' THEN RAISE; END IF; END;
  -- 3. A creation that changed since it was read is left alone.
  r := public.studio_book_from_creation(P,K,C1,T0 - interval '1 second',B1,book);
  ASSERT r->>'status' = 'stale', 'stale read must not convert';
  -- 4. A book record that is not exactly this creation as chapter 1, in its own kind, is refused.
  BEGIN PERFORM public.studio_book_from_creation(P,K,C1,T0,B1,book || jsonb_build_object('chapterIds',jsonb_build_array(C1::text,C2::text))); RAISE EXCEPTION 'invalid book accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%invalid book%' THEN RAISE; END IF; END;
  BEGIN PERFORM public.studio_book_from_creation(P,K,C1,T0,B1,book || '{"format":"story"}'); RAISE EXCEPTION 'wrong kind accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%invalid book%' THEN RAISE; END IF; END;
  -- 5. Injected failure after the first write (the new book's id collides with an existing row): the first write is undone too.
  BEGIN PERFORM public.studio_book_from_creation(P,K,C1,T0,C2,book); RAISE EXCEPTION 'collision accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  SELECT * INTO row1 FROM public.studio_creations WHERE id = C1;
  ASSERT row1 = row0, 'after refusals and an injected failure the creation is exactly as it was';
  ASSERT (SELECT count(*) FROM public.studio_creations WHERE parent_id = P AND kind = 'book') = 0, 'no book left behind';
  ASSERT (SELECT count(*) FROM public.studio_project_history WHERE creation_id = C1) = 0, 'no history row left behind';
  checks := checks + 9;

  -- 6. A creation being painted is not converted.
  UPDATE public.studio_creations SET details = details || '{"paintState":"painting"}' WHERE id = C2;
  r := public.studio_book_from_creation(P,K,C2,T0,B_OTHER,book || jsonb_build_object('chapterIds',jsonb_build_array(C2::text)));
  ASSERT r->>'status' = 'busy' AND (SELECT details->>'bookId' IS NULL FROM public.studio_creations WHERE id = C2), 'painting creation left alone';
  checks := checks + 1;

  -- 7. Success: book and link appear together; the creation's own content is untouched.
  r := public.studio_book_from_creation(P,K,C1,T0,B1,book);
  ASSERT r = jsonb_build_object('status','created','bookId',B1::text), 'created';
  SELECT * INTO row1 FROM public.studio_creations WHERE id = C1;
  SELECT * INTO bk FROM public.studio_creations WHERE id = B1;
  ASSERT row1.details - 'bookId' = row0.details AND row1.details->>'bookId' = B1::text, 'creation keeps every detail and gains only its book link';
  ASSERT row1.title = row0.title AND row1.body IS NOT DISTINCT FROM row0.body AND row1.images = row0.images AND row1.style_key = row0.style_key AND row1.kind = row0.kind AND row1.created_at = row0.created_at, 'creation words, art and look unchanged';
  ASSERT row1.project = 'Pip and the Map' AND row1.position = 1 AND row1.updated_at > row0.updated_at, 'creation placed as chapter 1 with a new save time';
  ASSERT bk.kind = 'book' AND bk.parent_id = P AND bk.child_id = K AND bk.title = 'Pip and the Map' AND bk.project = 'Pip and the Map' AND bk.position = 0 AND bk.style_key = 'cartoon' AND bk.images = ARRAY['synthetic/cover.png'] AND bk.details = book, 'book saved whole';
  ASSERT (SELECT count(*) FROM public.studio_project_history WHERE creation_id = C1) = 1, 'the usual single history entry for the creation';
  -- 8. Retry / second tap / the loser of two simultaneous requests (it waits for the row lock, then sees the link): same book, nothing new.
  r := public.studio_book_from_creation(P,K,C1,T0,B_OTHER,book);
  ASSERT r = jsonb_build_object('status','existing','bookId',B1::text), 'retry returns the same book';
  r := public.studio_book_from_creation(P,K,C1,row1.updated_at,B_OTHER,book);
  ASSERT r->>'status' = 'existing', 'second request with a fresh read returns the same book';
  ASSERT (SELECT count(*) FROM public.studio_creations WHERE parent_id = P AND kind = 'book') = 1, 'one book only';
  ASSERT (SELECT s = row1 FROM public.studio_creations s WHERE id = C1), 'retries change nothing';
  checks := checks + 9;

  -- Chapters ---------------------------------------------------------------------------------------------------------
  seen := bk.updated_at;
  chap := jsonb_build_object('genre','Adventure','styleKey','cartoon','characterIds','[]'::jsonb,'bookId',B1::text,'finished',false,'castSnapshot',comic->'castSnapshot','workspace','{"v3":true,"recap":"Last time…"}'::jsonb);
  -- (the new book record deliberately omits modelLock: the existing lock rule must keep it)
  book2 := (book - 'modelLock') || jsonb_build_object('chapterIds',jsonb_build_array(C1::text,CH2::text));
  -- 9. Isolation and stale reads.
  BEGIN PERFORM public.studio_start_chapter(P2,K2,B1,seen,CH2,'Issue 2',chap,book2); RAISE EXCEPTION 'other family started a chapter';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%book not found%' THEN RAISE; END IF; END;
  r := public.studio_start_chapter(P,K,B1,seen - interval '1 second',CH2,'Issue 2',chap,book2);
  ASSERT r->>'status' = 'stale', 'stale book read must not add a chapter';
  -- 10. The book may only gain this one chapter at the end; dropping, reordering, another look or a chapter linked elsewhere is refused.
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,seen,CH2,'Issue 2',chap,book2 || jsonb_build_object('chapterIds',jsonb_build_array(CH2::text))); RAISE EXCEPTION 'dropped chapter accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%invalid chapter%' THEN RAISE; END IF; END;
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,seen,CH2,'Issue 2',chap,book2 || '{"styleKey":"crayon"}'); RAISE EXCEPTION 'look change accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%invalid chapter%' THEN RAISE; END IF; END;
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,seen,CH2,'Issue 2',chap || jsonb_build_object('bookId',B_OTHER::text),book2); RAISE EXCEPTION 'foreign link accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%invalid chapter%' THEN RAISE; END IF; END;
  -- 11. An id that belongs to other work or another family is refused.
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,seen,C2,'Issue 2',chap,book2 || jsonb_build_object('chapterIds',jsonb_build_array(C1::text,C2::text))); RAISE EXCEPTION 'own other work reused';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%chapter id in use%' THEN RAISE; END IF; END;
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,seen,FOREIGN_ROW,'Issue 2',chap,book2 || jsonb_build_object('chapterIds',jsonb_build_array(C1::text,FOREIGN_ROW::text))); RAISE EXCEPTION 'foreign row reused';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%chapter id in use%' THEN RAISE; END IF; END;
  -- 12. Injected failure after the book was updated (the chapter cannot be saved without a name): the book update is undone too.
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,seen,CH2,NULL,chap,book2); RAISE EXCEPTION 'nameless chapter accepted';
  EXCEPTION WHEN not_null_violation THEN NULL; END;
  ASSERT (SELECT s = bk FROM public.studio_creations s WHERE id = B1), 'after refusals and an injected failure the book is exactly as it was';
  ASSERT NOT EXISTS (SELECT 1 FROM public.studio_creations WHERE id = CH2), 'no chapter left behind';
  ASSERT (SELECT s = row1 FROM public.studio_creations s WHERE id = C1), 'chapter 1 untouched';
  ASSERT (SELECT parent_id = P2 AND details->>'bookId' = B1::text FROM public.studio_creations WHERE id = FOREIGN_ROW), 'other family row untouched';
  checks := checks + 11;

  -- 13. Success: chapter and book link appear together; earlier work untouched; the book's model lock survives.
  r := public.studio_start_chapter(P,K,B1,seen,CH2,'Issue 2',chap,book2);
  ASSERT r->>'status' = 'created' AND r->>'chapterId' = CH2::text, 'chapter created';
  SELECT * INTO bk FROM public.studio_creations WHERE id = B1;
  ASSERT bk.details->'chapterIds' = jsonb_build_array(C1::text,CH2::text) AND bk.details->'modelLock' = comic->'modelLock' AND bk.updated_at > seen AND (r->>'bookUpdatedAt')::timestamptz = bk.updated_at, 'book lists both chapters in order, lock kept, new save time reported';
  ASSERT (SELECT kind = 'comic' AND parent_id = P AND child_id = K AND title = 'Issue 2' AND project = 'Pip and the Map' AND position = 2 AND style_key = 'cartoon' AND details = chap AND deleted_at IS NULL FROM public.studio_creations WHERE id = CH2), 'chapter saved whole with the frozen copies and recap it was given';
  ASSERT (SELECT s = row1 FROM public.studio_creations s WHERE id = C1), 'chapter 1 untouched by chapter 2';
  -- 14. The same request again returns the same chapter and changes nothing (even with an old read).
  r := public.studio_start_chapter(P,K,B1,seen,CH2,'Issue 2 again',chap,book2);
  ASSERT r->>'status' = 'existing' AND r->>'chapterId' = CH2::text, 'retry returns the same chapter';
  ASSERT (SELECT s = bk FROM public.studio_creations s WHERE id = B1) AND (SELECT title = 'Issue 2' FROM public.studio_creations WHERE id = CH2), 'retry changes nothing';
  -- 15. Two different chapters started together: the second waits for the lock, then finds its read is old and writes nothing…
  book2 := book2 || jsonb_build_object('chapterIds',jsonb_build_array(C1::text,CH3::text));
  r := public.studio_start_chapter(P,K,B1,seen,CH3,'Issue 3',chap,book2);
  ASSERT r->>'status' = 'stale' AND NOT EXISTS (SELECT 1 FROM public.studio_creations WHERE id = CH3), 'the later request cannot overwrite the first chapter';
  -- …and even with a fresh save time, a record built from the old chapter list is refused.
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,bk.updated_at,CH3,'Issue 3',chap,book2); RAISE EXCEPTION 'chapter 2 was dropped';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%invalid chapter%' THEN RAISE; END IF; END;
  -- After re-reading, it is added after the first, nothing lost.
  r := public.studio_start_chapter(P,K,B1,bk.updated_at,CH3,'Issue 3',chap,book2 || jsonb_build_object('chapterIds',jsonb_build_array(C1::text,CH2::text,CH3::text)));
  ASSERT r->>'status' = 'created', 'second chapter added after a fresh read';
  ASSERT (SELECT details->'chapterIds' = jsonb_build_array(C1::text,CH2::text,CH3::text) FROM public.studio_creations WHERE id = B1), 'three chapters in order';
  ASSERT (SELECT array_agg(position ORDER BY position) = ARRAY[1,2,3] FROM public.studio_creations WHERE parent_id = P AND details->>'bookId' = B1::text), 'places 1, 2, 3';
  -- 16. A deleted book takes no chapters.
  RESET ROLE;
  UPDATE public.studio_creations SET deleted_at = now() WHERE id = B1;
  SET LOCAL ROLE service_role;
  BEGIN PERFORM public.studio_start_chapter(P,K,B1,bk.updated_at,CH4,'Issue 4',chap,book2); RAISE EXCEPTION 'deleted book took a chapter';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%book not found%' THEN RAISE; END IF; END;
  RESET ROLE;
  checks := checks + 12;

  -- 17. Nothing that existed before this run was changed.
  SELECT count(*), md5(coalesce(string_agg(id::text||updated_at::text||md5(coalesce(details::text,''))||title||coalesce(project,'')||position::text, '' ORDER BY id),'')) INTO n1, h1
    FROM public.studio_creations WHERE parent_id NOT IN (P,P2);
  ASSERT n1 = n0 AND h1 = h0, 'existing creations must be untouched';
  ASSERT (SELECT count(*) FROM public.studio_project_history WHERE parent_id NOT IN (P,P2)) = hist0, 'existing history must be untouched';
  checks := checks + 2;

  RAISE EXCEPTION 'ROLLBACK_ONLY_OK: % checks passed; existing creations % (fingerprint %), existing history rows %; every made-up row is now rolled back', checks, n0, h0, hist0;
END $t$;
