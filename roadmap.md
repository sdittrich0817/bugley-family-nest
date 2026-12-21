- [x] Comic Creator Phase A1 live checks after the drawing-service outage: smoke test on all three models passed; drawing-break notice switched off; temporary test family verified exact words, story continuity, frozen character copy after a character edit, one-detail revision, safety block, interrupted-draw and lost-claim refunds (once only), history restore and older-comic opening; test family deleted. Before/after test (5 stories + 3 hard cases, 54 pictures, ≈$9.40 of $25) saved to Files; average 2.8 → 4.9.
- [ ] Shea to add his own before/after scores and decide on publishing Phase A1 (not published).
- [ ] Decide whether refunds for drawings paid with bonus Glow should go back to bonus (today they land in daily Glow, which the nightly refill can absorb). Not changed.
- [x] First-session Phase B: welcome Play opens Memory Meadow (5–6), Dragon Catch (7–9) or Cosmic Maze (10–12); Create opens the character-first Create start. Verified live per band with a temporary test player (removed). Explorers guided first panel/ready-made character not possible without comic changes.
- [x] First-session Phase C: Memory Meadow and Dragon Catch finish takeaways now credit only recorded pairs/photos/caught mistakes; Cosmic Maze already credits only a reached portal. Create takeaway not added (needs a Create-flow change; awaiting Shea).
- [x] First-session Phase D: each Parent Hub child card shows the first-welcome outcome (waiting / available / seen / skipped / chose Play with game / chose Create, with date). Verified live with a temporary Explorer (waiting → Kid Zone PIN → Play → Hub shows Chose Play · Dragon Catch); phone/tablet/desktop sizes no overflow; temporary player removed. Full suite 342 tests pass.
- [ ] Physical iPhone/iPad/Android check of welcome + Hub (needs a person with the devices; only simulated sizes tested).
- [x] Make Studio drawing styles visible upfront and display the selected/saved genre and style during creation, including reopened work; existing generation and character locks unchanged. Twenty-four Studio tests pass; preview build OK. Live creation walkthrough blocked: no matching parent session available, and Studio correctly redirects to child entry. No image-quality certification claimed.
- [x] Prepare branded parent verification and welcome emails; verification uses the managed auth handler, and welcome follows first verified family setup with a stable event key. Sixteen account/family/email tests pass; both email previews render at phone/desktop widths with no overflow; unauthenticated email endpoints return 401 without redirects.
- [ ] Verify real parent signup → inbox verification → family setup → welcome delivery (blocked: notify.bugley.app DNS verification and publishing; no real inbox test performed). Existing parents are not emailed in bulk; safety alert emails are not part of this change.
- [x] Tester mode: full payment flow visible with clear "no real payment" messaging; testers can register and send feedback.
- [x] Bugley's Quest: Glimmerwood map, solo chapters, Campfire on Family Table, Hub quest progress, admin news side-quest drafts. Glimmerwood saved unpublished for Shea review.
- [x] Simplify parent-led tablet handoff in setup/Hub/settings, expose home-screen instructions and pairing at child entry, and show remembered login/daily limits per child. Public entry/install/pair navigation verified at 390/768/1024px without overflow or page errors; 18 login/access tests pass, build OK. Parent handoff and physical installation remain blocked by parent unlock/device availability as tracked below; no email/push delivery added.
- [x] Complete read-only site/source audit of parent setup, child entry, installation, oversight and alerts; public screens verified, 30 targeted tests pass. Consolidated findings in .lovable/family-access-audit.md; no application changes. Signed-in and physical-device claims remain unverified.
- [x] Deep security scan reported; sticker sharing and payment return links fixed.
- [x] Publish the October family AI roundup after Shea confirmed source review and explicitly approved the exact AI-assisted take and guidance. Published record and approved words read back; nine editorial tests pass. Other three drafts unchanged; Hub visual readback still blocked by existing Kid Zone lock.
- [x] Replace three parent resource placeholders with substantive guidance updated November 2, 2026 and October source links; all three public articles verified live without errors. Four recent sourced stories saved/read back as unpublished news drafts with empty response/guidance; nine editorial tests pass; build OK. Admin UI readback remains blocked by existing parent lock.
- [x] Smooth page navigation: stable site frame during unchanged access checks, shared progress/pending feedback without artificial minimum delay, public-nav intent preloading, subtle reduced-motion-aware arrival, and router-only scroll restoration. Live slow-load/header and forward/top/back-to-750px checks passed; 22 access/restoration/recovery tests pass; build OK.
- [ ] Verify unlocked parent-to-parent and child-to-child transitions live (blocked: injected parent session still redirects /hub to locked /kids; successful parent unlock and child login unavailable). No access checks skipped or cached.
- [x] Promote news above the crew in a prominent full-width band; add per-child 7/30-day/all-time interaction reports, exact request/reply evidence, safety counts and text downloads. Four report calculation tests pass; build OK.
- [ ] Verify child report opening/download and promoted news layout live (blocked: parent session still redirects to locked Kid Zone; normal parent unlock needed). Reports describe recorded activity, not personality or complete screen time.
- [x] Add Google News family-AI shortlist discovery, admin response/guidance prompts and reviewed Parent Hub publication; real feed returned 10 draft candidates, 9 publication/access tests pass, build OK. No commentary generated or published.
- [ ] Verify news discovery/save/publish and family readback live (blocked: parent/admin preview session redirects to locked Kid Zone; normal parent unlock needed).
- [x] Build simpler Parent Hub: important updates, expandable recorded child history, reassuring AI guidance and per-child Always/default or 24-hour remembered login; boundary and restoration tests pass; build OK.
- [ ] Verify refreshed Hub saved controls/history and parent screen layout live (blocked: both injected and freshly minted parent sessions redirect to locked Kid Zone; normal parent unlock needed). History is recorded domain activity, not every edit or local practice round.
- [x] Restore a visible home-page login at small screen widths; verified at 695×594 that it opens /login.
- [x] Implement Bugley Kids manifest/generated preview-safe worker, public Kids entry, private device/pair/PIN records, selected-child authorization, revocation and daily-time heartbeat, settings and illustrated installation/device-lock guides. Local parent session is removed when trusting this device; PIN permits navigation only, normal parent sign-in still protects Hub.
- [ ] Verify successful trusted-device setup, QR/short-code approval and redemption, child login and PIN exit end-to-end (blocked: available parent session is Kid-Zone locked, no successful parent password/PIN available; no device/PIN records created).
- [ ] Verify published installation/offline startup and real phone/tablet behavior (blocked: not published on user request, no physical devices; preview intentionally has no service worker).
- [x] Kids follow-up checks: 144 tests pass; invalid pairing rejected, untrusted Kids entry asks a grown-up, wrong parent exit password rejected, offline message shown, no preview worker, 4 widths have no overflow for tested public pairing and existing player/exit screens; build OK. No family Glow spent.
- [x] Add verified parent signup, adult attestation, profiles and timestamped consent.
- [x] Add login, forgot/reset password and private parent account page.
- [x] Replace waitlist actions with real account navigation; preserve waitlist data.
- [x] Verify account flows and family isolation.
- [x] Name the studio: one Bugley's Studio with two doors, Stories and Games; add the Games door to the site.
- [ ] Confirm the print partner's real limits (minimum page count, sizes, layouts) and replace the provisional wording on /studio-preview.
- [ ] Confirm the COPPA answer on /safety with legal review before it stays published.
- [x] Replace placeholder article text on /resources with real parent posts and current source links.
- [x] Build private /setup, child profiles and credentials, and parent child settings for ages 5–12.
- [ ] Verify saved family setup, editing/removal and family isolation with an active parent session (blocked: no signed-up parent exists).
- [ ] Add email notifications for new co-op demo requests and waitlist entries.
- [x] Add a "How they learn" page to the main menu (method, strands by age, seasons, end goals).
- [x] Reshape How it Works into the whole Bugley picture: learning + studio + parent side, linking to both.
- [x] Stripe billing: Family/Family Plus with 14-day trials, plan picker, Hub billing, Kid Zone pause.
- [x] Studio foundation: home, sidekick, safety guard, album, Hub feed.
- [ ] Go live with real payments (blocked: Shea claims the payments account and verifies the business in the Payments tab).
- [x] Image pipeline, admin Image Models + Style Recipes, 10 art styles, Character Creator, Picture Maker.
- [x] Build Story Maker: map, child-authored pages, continuity coaching, locked-style illustrations, chapters and album flipbook.
- [ ] Verify complete Story Maker finish/cover and chapter continuation with a longer live test (first-page save, illustration and album reopen verified; further drawings require more glow). Dec 18: finish, free cover, reopen and Chapter 2 linking passed with stand-ins only; real drawings still unverified.
- [x] Configure Replicate models; a live story illustration rendered and reopened successfully.
- [x] Comic Maker (one-shot comics, layouts, panels, text layers, cover, flipbook)
- [x] Multi-chapter Books (Story Bible, chapters, Book Builder, print counter, Hub view)
- [x] Game Studio home + Arcade (4 games, pass and play, admin content)
- [x] Game Builder (6 templates, interview, editors, playtest coach, Family Arcade)
- [x] Printed books: kid "Ask to print", Hub ordering with Lulu pricing + Stripe, free Family Plus credit, print PDFs, Lulu validation/submit, admin formats + sandbox/live.
- [x] Simplify Make a Picture to idea → look → optional hero, auto-saved preview (1 glow), upgrade (2 more), and Try again; unit tests and signed-in idea/style flow verified.
- [ ] Verify successful Picture preview and print-resolution upgrade readback (blocked: live test output was rejected by the image safety check; glow refunded).
- [ ] Connect Lulu sandbox keys and run a test print order end to end (blocked: Shea creates a Lulu developer account).
- [ ] Confirm Lulu product codes and the 24-page softcover minimum with Lulu (blocked: Lulu account).
- [x] Rebuild Tell a Story with Bugley Steps, hidden age-sized beats, child-authored pages, automatic illustrations/cover and chapter continuation; live first-page save/image/reopen and three screen widths checked.
- [x] Rebuild Build a Comic with guided panels, genre-aware setup, automatic layouts/camera/bubbles, editable speech/sound effects, covers and Issue 2; live panel save/image/reopen and no-glow speech/sound changes verified.
- [ ] Verify complete comic cover, Issue 2 and multi-issue print preview live (first panel and speech verified; finishing the test comic needs more daily glow). Dec 18: cover, publish, reopen and Issue 2 linking passed with stand-ins only; real Issue 2 drawing and print preview still unverified.
- [x] Rebuild PLAY with four launch games, illustrated previews, bounded rounds, family scores/rewards, Bugdex, safe doodle vision and shared admin sticker library; all four games, new one-glow sticker, saved collection/results and three screen sizes verified live; 117 tests passed.
- [ ] Verify sibling pass-and-play with a second family child (blocked: only one child exists); test bulk admin generation at scale before growing the starter library to thousands.
- [x] Add ages-7+ Bugley Guesses, admin-managed Mystery Manor, Glow Dash with bounded spoken remixes and family sharing; both guessing roles, solved case, dash/remix/share readback, saved rewards and three menu sizes verified.
- [x] Report Studio audit findings: safety UI/server probes, deployed permissions, art safeguards/rates, simplicity counts and timing gaps; no application fixes made.
- [x] Close Studio parent-action and direct-title bypasses; server lock + restrictive policies; live child checks block gift/feed/title writes and storage tampering, and reject wrong parent passwords.
- [x] Fail closed on moderation/notification failures and unavailable/failed drift checks; preserve book art snapshots, require portrait provenance, bound image downloads, and show fixed safety alternatives.
- [x] Remove parent activity fetch/feed caps; keep read notifications visible; include private family Dash remixes.
- [x] Bound every PLAY duration below 300 seconds, cap custom playtests, stop Dash on elapsed time, and hide timed-out gameplay even while requests are pending; simulated Creature Lab ending verified.
- [x] Reduce shared guide/PLAY/style choice lists; split character details and game interviews/edit sections into steps; preserve authored words and add Sprouts guide read-aloud.
- [x] Simplify Book Builder setup, chapter/cast choices and memory/author/dedication/cover editing; opt-in typing/voice, saved dedication readback, no horizontal overflow in 9 CSS-skin/size checks. Also page the legacy shared setup genre choices.
- [x] Measure live taps: picture preview 6 (typed idea, no hero); attempted print-quality finish 7 but upgrade failed; Say It, See It started in 3.
- [ ] Certify finished-picture and five-page-story taps (blocked: print-quality image output rejected; no Sprouts child for actual five-page guided flow).
- [ ] Complete ten-style 12+12 art matrix (blocked: 18 existing Glow remaining vs at least 720 for scenes alone; comic sample provider timeout, upgrade output rejected). Fresh reference hero and two Classic Comic story image checks passed first attempt, 98/96 scores, google/nano-banana-pro; no full-style failure-rate claim.
- [ ] Verify sibling pass-and-play and real age-specific/voice behavior (blocked: one Explorers child, no physical microphone/device access). CSS-only skin tests are not actual Sprouts/Builders child tests.
- [x] Follow-up regression: 137 tests pass; build OK; no browser errors during saved book editing. Test creations were added to the family album; Glow total went 26 to 18 through normal charges/refunds only.
- [x] Remove duplicate Kid Zone page lock and defer parent redirects until server mode is checked; 7 targeted tests pass, wrong password stays blocked, build OK.
- [ ] Confirm successful password exit to Parent Hub in Shea's preview (blocked: no parent password available for a real successful-password check).
- [x] Approved-fix regression check: 136 tests pass; live name/school/address/hometown alerts saved (4 events/4 notifications), unsafe/copyright redirected, original Moon/Zippy idea allowed, safe Creature Lab turn completed; three screen widths showed no horizontal overflow.
- [x] Studio Create redesign: character vault + 3-step hero builder with detail-check, child-chosen story/comic length, approved outlines, full version history with undo/reopen, actionable Bugley chips, glow idempotency + kind-aware refunds; 152 tests pass, typecheck clean.
- [ ] Live-verify the new Studio create flow end-to-end in preview (blocked: Dawnie Dee’s secret numbers unknown; need them or permission to reset).
- [x] Studio 2.1: idea box first, no per-page AI question swap, Comic/Story/Picture up front, timing logs
- [x] Studio 2.2: review current architecture and propose one persistent creative workspace; no application or family-data changes.
- [x] Studio 2.2 approved workspace: durable idea-first comic/storybook/picture, inline characters, explicit drawing, contextual Bugley, length choices, history restore and picture editing. Verified approved Pickles/first comic drawing, dialogue restore, exact story words after refresh, picture preview + upgrade readback, phone no overflow; 164 tests pass and build OK. Test projects remain in the album; normal Glow balance moved from 26 to 16 during generation checks.
- [ ] Studio 2.2 complete comic cover/finish/book and remaining illustration verification (blocked: second-panel drawing did not save during the timed test; subsequent child sign-in returned “Something went wrong. Try again.”). No full-finish or provider reliability claim; existing account/device/physical-voice and art-matrix limitations remain above.

## Story book-making improvements
- [x] Add contextual optional coaching, saved page layouts and chapter headings, title-page/book preview and read-through. Verified as Dawnie: exact words/layout/heading survive reload, live page check and sparks, Addie’s existing art in preview, mobile no overflow, unchanged 82 Glow; temporary test drafts removed. 42 tests pass; build OK. Physical audio and printed output not verified.

## Create Studio V3 (comic journey) — built 2026-10-25
- [x] Add Back to Studio and Create some more; shared player restoration and trusted fallback tested (17 tests), navigation and unchanged finished Marilu verified using authenticated parent’s owned child. Fresh child PIN sign-in failed during verification, so child-authenticated repeat remains unverified; build OK.
- [x] Fix shared comic slideshow advances and preserve in-picture speech bubbles; Marilu manual/automatic playback and 894×594 display verified, 15 regression tests pass, build OK; saved artwork and words unchanged.
- [x] Approved character-first revision: larger shared helping Bugley and homepage flying character; new/saved character, freeform missing-detail probing, optional sparks, portrait approval then picture/comic/story chooser; selected character/style carried through, title/count and sequential child descriptions, targeted reference-based redraws preserving original art on failure.
- [x] Connect Studio home to revised Create, route saved V3 album entries back to V3, resume character drafts, history pagination, and link book continuation; legacy readers and games remain compatible.
- [x] Live existing-character comic: Pickles → chosen one-panel comic → drawing → skip speech → cover → finish → refresh/readback, no browser errors and no 695px overflow. Used normal 6 Glow, Dawnie now at 0; test comic and text drafts remain in album.
- [x] Live text checks: incomplete dog description asks missing name; full original Super Ted description is accepted and draft restores; seven-page story keeps exact whitespace/spelling after refresh; picture scene restores; 390px/695px no overflow. Later text checks used authenticated parent access after child-login attempt cooldown, not a fresh child-login claim. 55 relevant tests pass; build OK.
- [ ] Live new portrait approval, art revisions, story illustrations/finish and picture generation/upgrade (blocked: 0 existing family Glow; no top-up permitted). Voice control is present where browser speech recognition is supported; physical microphone behavior remains unverified.

- [x] Add picture completion, celebration, and library readback without requiring more Glow. Verified Dawnie’s existing “Bodhi flying” picture finishes, survives refresh, appears once in My Album, and reopens complete; 20 relevant tests pass.
- [x] Create Studio feedback round (Oct 29): smooth page changes, clearer character start, picked-character highlight, hero assumed in scenes, quiet autosave, scroll-to-top while working, print-ready explained, player remembered, home character cards + Keep working, genre for all kinds, free cover from own art, type/tap panel count, no old-picture flash.
- [x] AI-generated bug profile avatars: two free successful AI attempts per child, then 1 Glow each; no parent approval. Private saved images, atomic attempt claims and failed-try refunds; seven relevant tests pass and build OK. Live Dawnie first free picture saved and survived refresh; one free try remains. Paid third attempt is unit-checked, not live-generated.
- [x] Add visible confirmed deletion in My Album, Keep working and open Create projects using existing recoverable deletion; live Dawnie confirmation and cancel verified, nine regression tests pass, build OK.
- [ ] Verify temporary draft deletion end-to-end (blocked: repeated child sign-in did not reach the album; no existing creations deleted).
- [x] Fix Marilu panel-change failures: observed provider E004 temporary outage; clear service-specific reasons, one delayed transient retry within the original Glow charge, fresh saved version after failure preserving edits. 13 tests pass; live panel 2 requested castles/ferries/flying animals/gardens/waterfalls revision saved with paintState done and new image, build OK.

## Games 2.0 Part 1
- [x] Refresh all nine active in-game visual worlds with adventure environments, dragon/submarine sprites, detailed feature-faithful Meadow specimens, story-world illustrations and game-scoped surfaces. Verified Dawnie's nine game screens and active play artwork, zero broken images/page errors and no 390px overflow; 23 regression tests pass and build OK. Gameplay, safety and reward rules unchanged.
- [x] Improve Glow Dash: four checked Jump/Wait examples train a local ml-knn pilot, visible brain reasoning, manual takeover, pause, finish gate and direct replay/All games. Dawnie completed the AI-piloted run (11 orbs), replay/exit worked, 390px had no overflow or page errors. Nineteen focused tests pass including all remix speeds and unchanged replay grading. No server or reward-rule changes.
- [x] Build Dragon Catch: illustrated flights, practice-camera mistakes in both directions, checked corrections retained for replay, six-photo album, All games and four-minute bound. Dawnie completed a real flight; replay showed learned corrections, exit worked, 390px had no overflow or page errors; 13 regression tests pass, build OK. No device camera, Glow or server rewards.
- [x] Rebuild Bugley Guesses with an illustrated garden, 30 secret pictures, visible decision-tree narrowing, yes/no/not-sure clues, mistake explanations, four-minute practice rounds, replay and All games. Nine tests pass; Dawnie completed a live round, replay/exit worked, 390px had no overflow or page errors; build OK. Local practice awards no rewards; existing server guessing unchanged.
- [x] Rebuild Silly Story Blanks with three illustrated worlds, transparent example-frequency word guesses, exact guarded child surprises, read-aloud comparison, server-backed stars, replay and All games. Nine focused tests pass; Dawnie completed a real round, earned the normal three stars, replay/exit worked, 390px layout had no overflow or page errors; build OK. Physical speaker output remains unverified.
- [x] Build isolated Wonderwood at /game-playground with generated woodland art and sprites, real local example-learning AI, mistake correction, picnic finale, optional read-aloud and a four-minute bound. Full browser round/replay and 390/894px layouts checked; no family data, Glow or existing game changes.
- [x] Arcade home, Glow Dash visual upgrade, new Creature Lab, Cosmic Maze (first playtest batch)
- [x] Ocean Quest built and playtested by Shea; Dragon Catch built and browser-verified.
- [x] Build and verify Memory Meadow: illustrated four-pair matching, real local feature-based guesses and immediate checked-pair learning retained in replay. Dawnie completed 4/4 and caught a mistake; replay/All games and 390px layout verified without errors. Ten focused tests pass; build OK. Four-minute cap, no Glow or rewards; Wave 2 remains approval-gated.
- [ ] Wave 2 and Part 2 — blocked on explicit approval

- [x] Comic Creator Phase A2 built in preview (Story Memory, late-added character snapshots, snapshot covers, private revision check). 388 tests pass. Picture test: 54 pictures, $7.96 of $15; comparison sheets + scoring sheet in Files; temporary test family fully removed. Fixed during testing: comic edits dropped frozen copies/memory; revision check compared the new picture with itself.
- [x] A2 missing-cover-character investigation: cause found (cover words only named the first hero; the character check accepted a missing friend) and fixed; 3/3 retest covers show both characters; $1.21 of $5; 390 tests pass; test family removed.
- [x] A2 published to bugley.app after Shea's approval; live smoke test passed (drawing, Story Memory, mid-comic frozen copies, covers with both characters, private change report, Glow, interrupted-drawing refund once only, older comics); test family removed; report in Files.
- [x] A2 cover correction (preview only): the child's words decide who is on the cover; unclear words keep every character; one decision drives both the picture and the character check. 398 tests pass; Pip-only preview cover passed first try, $0.31 of $2; test family removed.
- [x] A2 cover correction published to bugley.app (19 Nov): live Pip-only cover passed the character check with only Pip's frozen pictures sent; both frozen copies kept; 3 Glow charged once; 12/12 existing comics and 20/20 pictures present; ~$0.46; test family removed.
- [x] **Comic Creator 2.0 Phase A2 complete.** Known limitations: unusual or unclear English cover wording falls back to the full cast; one-detail changes can still alter unrelated details; cover layout and likeness aren't guaranteed on every drawing.
- [x] A3 discovery report delivered (no app changes); preview test family deleted.
- [x] Shea's A3 decisions received (name at end, Sprouts 4 styles + More looks later, idea-first in A3.4, A3.1 approved).
- [x] A3.1 quick wins (preview only): keep Comic choice through character creation, fix fast-tap race, first-visit wording, child-friendly stable errors, honest checking vs painting wait, Love it!/Change it, comic name optional until the end with own-words suggestions, post-drawing heading, "Comic name" wording. Tests + 3-age walkthroughs, max 1 paid drawing. Don't publish. — built and preview-tested (413 tests pass, 1 paid drawing); report delivered, awaiting publish approval.
- [x] A3.1 final checks before publish: phone error box at 390/320, child-friendly PIN lockout message, Bugley/heading overlap, resume a Comics character idea after leaving or reloading (before and after the character is made), full tests + walkthroughs.
- [x] Publish A3.1 (approved once checks pass) and live smoke test — published 19 Nov ~18:41 UTC, live check passed, test family deleted.
- [x] A3.2 (preview only): age defaults (Sprouts 2 panels, 4 looks + More looks; Explorers plan + Change; Builders open), clear voice with Listening/Stop/Got it/typing fallback, tappable comic sparks, quiet character-idea saving, tests, report. Don't publish. — built and preview-tested (457 tests pass, $0 drawings); report delivered, awaiting Shea's review and real-device mic test.
- [x] A3.2 extra (Shea's suggestion): after a short comic's last panel, Bugley celebrates and offers "Keep my story going!" to add panels to the same comic.
- [x] A3.2 final checks: voice privacy audit (founder decisions requested; the three new voice boxes held back), server-versioned character-idea saves (two-screen, delayed and reload tests), paid extension test (panel 3 drawn with frozen Pip and Story Memory; Glow once per delivered panel), 459 tests, three ages × three screen sizes.
- [x] A3.2 panel-4 drawing check: panel 4 drawn (3 pictures, $0.45; extension total ≈$2.10), frozen Pip and Dot kept, 3 Glow once, all four panels saved.
- [x] Turn off every child microphone ("Say it") — typing only until consent and privacy policy are updated (preview; reaches bugley.app only when published).
- [ ] Get microphones off on bugley.app — needs a publish, which would also ship A3.2; waits on Shea.
- [ ] A3.2 voice consent/disclosure changes — wait on Shea's decisions (and legal review of the privacy policy).
- [x] Remove the A3.2 temporary test family (account, 3 players, comics, 14 pictures deleted).
- [x] A3.3 (preview only, built and tested; awaiting Shea): Change it → Fix one thing / Draw a new one / Keep this picture; Glow check with Cancel before paid drawings; cover step "Use one of my pictures — FREE" or "Paint a new cover — 3 Glow"; tests, three ages × three sizes, report. Don't publish.
- [x] A3.3 real-drawing check (≤$1 approved): accidental fix + approved redraw + cover = 4 pictures ≈$0.60; Glow 3 once each; test family deleted.
- [x] Publish A3.3 (approved Nov 23): refund-once checks passed (free, rolled back); published to bugley.app; free live smoke test passed (no drawings, no Glow); test family deleted.
- [x] A3.4 discovery and design report (idea-first start for Explorers/Builders; Sprouts unchanged) delivered to Files with mockups. No code, database changes, paid drawings, Glow or publishing.
- [x] Shea's A3.4 decisions received (Nov 23); A3.4.0 authorized, preview only.
- [x] A3.4.0 server character rule (preview only): comic panels/covers need an approved character with valid frozen copies, checked before claim/charge; drawn V3 comics keep a character; unused idea-start removed and older comic starts closed to new comics. 503 tests pass; $0 spent. Report delivered; awaiting Shea's GO to publish.
- [x] A3.4.0 published to bugley.app Nov 23 (requested 18:50 UTC, confirmed live by 18:53 UTC) after a no-cost preview check of Bugley's "Start a comic" button; live smoke test passed with no AI, drawings or Glow.
- [x] A3.4.1 idea-first core authorized (Nov 23, preview only, no paid drawings): "Start with my idea" for Explorers/Builders, exact idea saved, cast (≤3, one look) and plan before panel 1, idea card + "Use my idea words" + "What happens first?", save/resume (idea, cast, linked character draft), Sprouts refused on the server.
- [x] A3.4.1 built with automated tests (idea rules, server steps with stand-ins, screens); full suite passes.
- [x] A3.4.1 walkthroughs (ages 8 and 11; phone, tablet, desktop; stand-in pictures) and implementation report; temporary players removed.
- [x] A3.4.1 paid acceptance test finished Nov 25 after Shea raised the cap to $2.05: both panels drawn first try, 3 Glow each, ledger matched; actual ≈$2.30 (≈$0.25 over the cap, reported). A3.4.1 was then published with the AI cost audit. (Status corrected Dec 18 from the paid-acceptance report and publication record.)
- [x] A3.4.2 polish built in preview only (Dec 18, approved by Shea): "Edit my idea" on the idea card (explicit save, existing safety check, version-safe, changes only the idea), saved characters named in the idea glow as a hint, and comic-name ideas may use the idea's own words (no AI). 1001 tests pass; stand-in walkthroughs at ages 6/8/11 × 320/390/820/1280 with reload, character-first and finished comics, and Glow-check Cancel: 0 Glow, 0 drawings, no real family data. Not published; not checked on a real device or with real accounts.
- [ ] Publish A3.4.2 — waits on Shea's approval.
- [x] Studio "finish and continue" pass, preview only (Dec 18, approved by Shea): audited and exercised finishing, reopening, the book path and next chapter/issue for comics, stories and pictures with stand-ins. Fixed: honest change wording for stories and pictures; "Open my book" instead of a failing "Make a book" on work already in a book; book chapters made in Create now open in Create; the "Last time…" recap stays visible and the new chapter names its star; keyboard button no longer hides the chapter box while microphones are off; a Create comic's idea can't be changed through the older save; four narrow-phone button/header spills. 1029 tests pass; full production build passes; 75 stand-in walkthroughs (ages 6/8/11 × 320/390/820/1280): 0 real Glow, 0 drawings, no real family data. Not published.
- [x] Founder chose Create with frozen references for later issues/chapters (Dec 20); preserve exact words, previous art, locks, intentional cast additions and recap/resume. Preview only; no games or publication.
- [x] Continuation atomic saves (founder-approved Dec 20): migration 0049 adds service-only `studio_book_from_creation` and `studio_start_chapter`; 53 rollback-only database checks passed before and after applying; grants, policies, tables and all existing rows verified unchanged.
- [x] Later comic issues and story chapters open in Create with inherited frozen cast, exact-word story details, saved recap, age-default length with child choice, optional same-look new cast; older books keep the older editor. Mock closure walkthrough at ages 6/8/11 × 320/390/820/1280 (stand-ins only).
- [ ] Real-drawing acceptance of an Issue 2 (frozen-copy likeness, real refund path, real print preview) waits for separate founder approval of a bounded paid check. True two-session database concurrency is covered by row locks and sequential checks only.
- [x] Games 2.0 started on the founder's word (Dec 20); Studio development closure accepted, its real-drawing/refund/print and live signed-in checks stay release gates.

## Games 2.0 Wave 1 (Dec 20, preview only, not published)
- [x] Inventory of the nine Arcade/PLAY games (objective, feedback, ages, replay, access, rewards, strengths, gaps) in the Wave 1 report.
- [x] Ocean Quest: murky water hides what is coming; calibrated pretend sonar; limited lights per age; feedback from the dive's own record.
- [x] Creature Lab (Teach Bugley): secret guess until the child answers; quiz no longer trains Bugley; mistakes become a limited "teach again" choice with first-try vs second-try score; Builders choose their examples; four-minute stop.
- [x] Bugley Guesses: swap turn where the child picks the clue questions (split hint for Explorers, five bare clues for Builders), best count per session, four-minute stop.
- [x] Readable dark-on-light text on game card surfaces in the Builders theme (all games).
- [x] 1,103 tests pass; typecheck and production build pass; 208 stand-in browser checks at ages 6/8/11 × 320/390/820/1280. No server, reward, Glow, database or sign-in changes.
- [x] Wave 2 approved by the founder: Memory Meadow, Dragon Catch and Doodle Duel only; no publication or Wave 3.

## Games 2.0 Wave 2 (preview only)
- [x] Age-sized Memory Meadow rounds with locally tinted/scaled existing art, meaningful checked lessons, hidden guesses and fresh replay.
- [x] Dragon Catch age-tuned sightings and near-matches, inspectable classifier clues, checked corrections and next-flight practice.
- [x] Doodle Duel server-chosen age-banded words saved in existing session state; compatibility and adversarial stand-in tests, keyboard drawing.
- [x] Complete offline browser matrix: 12/12 runs, 192 grouped checks at ages 6/8/11 × 320/390/820/1280; error/expiry/recovery, keyboard, visuals; separate touch drawing and normal-motion touch checks passed.
- [x] Full regression 1,173 tests / 108 files; typecheck/build passed. Full Wave 2 review read 24 files; its one low feedback finding fixed and tested. Report/evidence delivered; no provider calls, real Glow, shared schema or publication. Stop for founder; no Wave 3.

## Games 2.0 Wave 3 (Dec 20, preview only, not published)
- [x] Cosmic Maze: Sprouts picture rules on fork-free paths; ordering, stepping, fuel mazes and compared ways for older children; on-board stop marker and what-the-rocket-saw picture; four-minute visit with an evidence-only finish note.
- [x] Mystery Manor (arcade): age-sized cases, subtler robot mistakes, sureness dealt separately from correctness, limited clue tests, four-minute stop, finish note from the cases played. Still offered to Sprouts as before, with two picture clues.
- [x] Silly Story Blanks: 27 sentences (was 9) drawn by the server into the saved round, per-word and reveal comparison with Bugley's counts, Sprouts wording; ages 5–9 gate, grading and bonus rules unchanged.
- [x] Tests, all-nine stand-in matrix, typecheck, build and independent review: see the Wave 3 report in Files.
- [x] All-nine quality pass started on the founder's word (Dec 20).

## Games 2.0 final quality pass (Dec 20, preview only, not published)
- [x] Before/after pictures of all nine games at ages 6/8/11, from the same play-through scripts on the old and new code.
- [x] Locally drawn game pieces replace emoji in Creature Lab, Bugley Guesses, Ocean Quest, Mystery Manor and Dragon Catch; Creature Lab rebuilt around sorting bins that show what Bugley was shown.
- [x] One shared finish screen, world-tinted panels (dusk kept for Builders), pressable tiles and shared feedback motions with reduced-motion guards; unfinished doodle kept through a reload.
- [x] Tests, all-nine stand-in matrix, typecheck, build, independent review of the whole pass plus the main Wave 3 code: see the quality report in Files.
- [ ] Release gates, each waiting on separate founder approval or on people: real phones/tablets and screen readers, playtesting with children and adults, real AI recognition of the Doodle word bank, live signed-in rewards and plan checks.
- [ ] Founder decisions still open: the two Mystery Manor age gates; the Silly Story Blanks three-star rule.
- [ ] Curriculum: not started; waits for the founder's word.
- [ ] Founder decisions still open: the Arcade's on-device Mystery Manor is offered to ages 5–6 while the server-graded PLAY Mystery Manor is 7+ (both left as they are); Silly Story Blanks gives three stars for any three accepted words, so it always qualifies for the daily bonus Glow (unchanged).
- [ ] Not checked: real phones/tablets, real signed-in families, screen readers, read-aloud voices.
- [ ] Real-drawing acceptance of finishing and continuing (story page, story cover, picture print-ready, book cover, next issue panel) — not run; needs Shea's approval and a cap.
- [x] Shea reviewed and approved publishing the cover correction.
- [x] Cover rule vs. child's words: fixed and published (child's words decide the cover cast).

## E1.0 AI cost architecture
- [x] E1.0 decision report (recommend Option B; E1.1 controls first)
- [x] E1.1 preview spending gate and caps implemented; technical development accepted under revised founder direction; publication still awaits separate founder approval.

## E1.1 — Technical development complete (preview only)
- [x] Central gate/reservations/ledger, family attribution, test isolation, allow-listed price contracts, original-byte AI cost bounds, SDK terminal/failure handling and administrator dashboard verified; production limits inactive.
- [x] Revised founder closure: 641/641 regressions, build OK, 30-day drawing price review expiry, fresh pinned-version/rate benchmark preflight, three-model/two-scenario bounded runner with private checkpoints; final acceptance and execution reports delivered. No paid execution/publication/model/Glow/microphone changes.
- [x] Stage 1 planning uses the approved provisional $1/credit assumption, not verified billing: maximum 9.687 credits + $0.8904 drawing list dollars = $10.5774 estimated, within $15. Mock-only execution; no live adapter/test session activated.
- [x] Separate pre-launch compliance checklist prepared; external replies do not block adult-only synthetic development.
- [x] Stage 1 executed Dec 1 (6 pictures, 0 retries, 2.2898 credits + $0.4452 list drawing; A/B/C sheets + key delivered).
- [ ] E1.1 publication and Stage 2 — wait on founder approval.
- [ ] Real-family pre-launch eligibility, privacy, consent, retention and contracts — waits on written provider/legal evidence; not an E1.1 development blocker.
- [ ] New deep security review result — asynchronous scan pending; confirmed critical runtime findings must be addressed. Existing dependency assessment and setup/progression/art-link warnings remain tracked; broad remediation waits on founder scope.

## E1.0 add-on — Image cost history investigation (report only)
- [x] Original model/cost history investigation delivered; no model or business-packaging changes.
- Stage 2 executed Dec 1 18:50–18:58 UTC (≈$7.04 provisional, 0 provider failures); results in Files e1/stage2. E1.2 calibration completed all 9 authorized results, including the 6 corrected Sol/Luna calls.
- [x] Close Stage 2 comparison evidence: preserve 19 generated pictures and distinguish 2 undrawn dependent Pro cases; deliver visual sheets and updated dataset counts.
- [x] Complete E1.2 calibration report: usage/credits, model/resolution validity and latency, checklist fields, candidate recommendation, exact main-screen calls and defensible reservation.
- [x] Reconcile 6.0032 reported credits versus 6.00245 Gateway logs; distinguish list prices from invoices.
- [x] Deliver independent human-labeling sheet for all 19 pictures; labels remain required before candidate accuracy comparison.
- [x] Stop for founder review; no production routing changes, regeneration, publication or paid held-out testing.

## E1.2 accepted / E1.3 safety economics (Dec 1)
- [x] Sol advances; Luna retained for later; Hydrogen removed; 171-call matrix cancelled; no more calibration.
- [x] Blind human-review package delivered (zip); automatic outcomes removed from the workbook.
- [x] Founder endorsed the preliminary AI-assisted labels for exploratory testing; they are not independent human ground truth.
- [x] Execute and reconcile the frozen-label Sol screen (≤5.441808 credits): stopped without replay after 33/57 calls over 11/19 pictures; 1.22012 known credits plus one unknown-cost rejected call; no drawings or retries.
- [x] Safety-verification recommendation delivered (non-paid).
- [x] Complete the exploratory safety pilot and report; embedded moderation unavailable. Dec 2 closure will distinguish 90 saved outcomes from the extra cancelled billed request and reconcile Gateway costs.
- [x] Report both experiments independently; no budget transfers or production changes.
- [x] Document the approved AI-imperfection learning philosophy without changing production acceptance, recovery, refund or commercial rules.
- Rule: future paid benchmarks retain provider prediction IDs and billing evidence.

## Dec 2 — Narrow safety architecture and resolve partial likeness evidence
- [x] Reconcile 90 saved safety outcomes plus one cancelled billed request: 5.4736836 Gateway credits within 6.8; separate completed verdicts, filters, text and marks. Original evidence/hash manifest preserved; no new calls.
- [x] Deliver partial Sol report: 33 attempted / 31 terminal-completed; HTTP 400 reconciled, rejected-call price unknown; 0.167008 held, 4.054680 conservative remaining capacity; no replay.
- [x] Prepare 150-item Luna/Astra held-out scope, recruitment and independent label sheets; proposed maximum 67.434960 credits, no execution authorization.
- [x] Deliver corrected end-to-end economics: ~$0.140–$0.191/panel including 0.08-credit processing assumption, ~$14.01–$19.11/100-panel month at unverified $1/credit, before character/helper overhead; no production or commercial changes.
- [ ] Complete independent labels with Shea and another adult (confirmed Dec 2); needs the second adult/tie-break reviewer and a licensed frozen 150-item dataset. Paid execution separately requires founder approval and an attempt-before-send journal; not implemented this phase.
- [x] E1.4: durable benchmark journal (12 mocked tests), supporting-AI audit, optimisation proposals, likeness alternatives, held-out dataset slot plan and offline adults-only review tool. Report in Files (e1/e1.4).
- [ ] E1.4 follow-up: Shea decides on optimisation proposals 1–5; wire existing runners to the journal.
- [ ] Source and licence-check 150 held-out safety pictures; recruit second reviewer and adjudicator (needs people).
- [ ] Held-out safety run (≤67.434960 credits) and 24 deferred Sol slots — each awaits separate approval.

## E1.5 — preview implementation (Dec 8; no paid calls/publication)
- [x] Privacy-preserving Comic Creator operation attribution and deterministic cost rollups.
- [x] Wire isolated likeness/safety runners to attempt-before-send journal; preserve prior evidence.
- [x] Exact-input, bounded, family/session/policy-equivalent allowed-verdict reuse with regression proof.
- [x] Deterministic bubble placement prototype and Story Memory functional findings.
- [x] Mock-only risk-based likeness/recovery prototype; preserve production checks/refunds.
- [x] Advance licensed 150-item safety sourcing queue; independent labels await adults.
- [x] Economic projections and Creative Studio remaining-work report.
- [x] Full regression and founder review stop; no publication or spend.

- [ ] E1.5 publication/paid validation — awaiting separate founder authorization; no publication or spend.
- [ ] Final 150 picture files, licence/content confirmation and independent labels — pending human review, second adult and adjudicator.

## Curriculum 2.0 — C1 (founder accepted Studio/Arcade preview phases as closed)
- [ ] Finish source-linked reuse/security audit and educator-reviewable 36-week draft blueprint.
- [ ] Complete Unit 1/Week 1 three-track pilot in existing Quest / Parent Hub / Family Table with synthetic offline fixtures.
- [ ] Verify full walkthrough/reentry/retry/negative guards at ages 6/8/11, widths 320/390/820/1280; regression/typecheck/build and independent review.
- [ ] Save content/rubric/portfolio documents and before/after visual evidence; report exact results and limitations; stop before Week 2.
- [ ] Production activation is blocked pending separate founder approval: additive pilot content rows and service-only completion permissions (exact SQL proposal; nothing applied in C1).
- Existing real-device/accessibility/real-AI/security/prelaunch gates stay open. No publication or remaining-week authoring.
