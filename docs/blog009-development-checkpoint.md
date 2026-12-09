# Blog 009 development checkpoint

November 20, 2026. Working repository: `C:\Users\dvmag\Documents\GitHub\MDCC_Digital_Commons-092626`.

## A. Starting State

PARTIAL — Blog 008 supplied a Node admin application, CSV drafts/queueing, Character Library, local H3 worker, individual Kling Motion Control submission/collection, and protected saved-video playback. The owner previously reported that the local application worked but had not pressed Kling. Earlier reports of 42 passing tests and a Supabase DNS problem were treated as historical claims and rechecked.

## B. Repository Audit

TESTED — Branch `codex/mdcc-video-library`, starting commit `ad28958`. At the start, only `.gitignore` and `start-mdcc-local.cmd` were untracked; tracked code was unchanged. `.env` and `.env.local` are excluded. Neither was copied into documentation or Git. `public_html` and Intel were not changed. No commit, push, merge or deployment was performed in this checkpoint.

Inspected `package.json`, `server.js`, `repository.js`, `csv-api.js`/existing CSV tests, `characters-api.js`/existing character tests, `kling.js`, `kling-api.js`, `schema.sql`, migrations 001–003, `public/assets/app.js`, `public/assets/app.css`, `public/sw.js`, server/repository/provider tests and launch configuration. Node retains the existing native HTTP architecture. Authentication is an environment-configured admin with scrypt, signed HttpOnly cookies, CSRF validation and login throttling. Worker routes use a separate bearer token. There is no SQL user-management implementation.

Initial command: `node --test test`: **42 PASS, 0 FAIL**. Build: `node scripts/check.js`: PASS. The printed upload/insert errors are intentional fault-injection tests, not live storage failures.

Confirmed defects/gaps: migration 003 missing in the live project; file retrieval failures returned a generic server error; logout cleared CSRF state and left sign-in disabled until reload; new primary video routes were secondary to general community navigation. Publication status and public-item insertion remain separate database operations and require a transactional design before claiming production reliability.

## C. SQL Assessment

TESTED — Read-only Supabase access is operational now. Items are reachable; generation jobs, CSV batches and characters are reachable and empty. The `mdcc-media` bucket exists and `public=false`. This check did not reproduce the previous DNS error. It does not prove write permissions, backup coverage or playback.

BLOCKED — Migration 003 probe returns PostgreSQL `42703`: `provider_external_id` does not exist. No remote migration was attempted. Apply `migrations/003_kling_tasks.sql` with authorized SQL administration, then rerun the readiness check. Application-service credentials are not a substitute for authorized SQL administration access.

COMPLETED — [Database decision](mdcc-database-decision.md): retain Supabase PostgreSQL and private Storage. No MySQL migration or new database/user is justified. Required video metadata maps to existing job IDs, engine, output_file and timestamps, with explicit derived generation/review states. No video bytes are placed in SQL.

PARTIAL — Intel search found five dashboard HTML exports in Downloads, not PHP source, SQL schema or backup procedures in the searched repositories. The PHP/PDO/cPanel architecture remains owner-reported. No Intel configuration, creator records or credentials were reused. Needed for a source-level assessment: sanitized PHP API/connection code, schema/migrations, and backup/restore procedure. PHP pooling or prepared-query behavior cannot be inferred from dashboard HTML. The research tool could not access the live Intel site; its status remains unverified.

## D. Implemented Changes

COMPLETED — Small changes in the existing app:

- `repository.js`: migration readiness probe; preserve upstream media HTTP status for specific error handling.
- `kling-api.js`: report migration readiness; reject new generation requests before any provider submission when migration 003 is absent.
- `server.js`: expose `video_id`, `job_id`, `provider`, `generation_status` and `review_status` to authorized library clients; retain private object paths only in SQL; return clear missing-file, unavailable-storage and invalid-range responses.
- `public/assets/app.js`: restore session bootstrap after logout; prioritize Create ASL video and Saved videos / Review; add ASL lessons view of already-published media with an explicit language-review disclaimer; display migration and playback errors and separate review state.
- `public/assets/app.css`: keep complete video frames visible with `object-fit:contain`, constrain video height, wrap review controls on mobile and allow sidebar scrolling.
- `public/sw.js`: bump static cache version.
- `test/kling-api.test.js`, `test/repository.test.js`, `test/server.test.js`: cover readiness failures before paid submission, status/error classification and metadata.
- `test/support/disk-repo.cjs`, `test/fixtures/test-bars.mp4`, `scripts/verify-video-library.cjs`: isolated durable test storage and playable synthetic fixture, with browser evidence. This adapter is test-only and is never selected by production startup.
- `scripts/audit-mdcc-readiness.cjs`: read-only metadata/bucket audit, no Kling calls; outputs no credential values.

The synthetic clip contains test bars, not a person, signing, approved references or generated content. No live records or objects were inserted to manufacture a successful production test.

## E. Video Persistence

TESTED — **44 automated tests pass, 0 fail** after changes. Package layout check passes. Browser test uses an actual H.264 MP4 and the existing admin → create job → worker claim → complete/upload → private library APIs, with a test-only disk adapter and simulated worker. It never loads `.env` or contacts Kling/Supabase. Server restart reconstructs both server and adapter from disk; it is not reuse of an in-memory repository. It is still NOT a live SQL/deployment test or an OS/process-reboot test.

| Required check | Isolated browser fixture | Live Supabase |
|---|---|---|
| 01 Appears in Saved Videos | PASS | NOT TESTED — no saved jobs |
| 02 Plays successfully | PASS — video time advances | NOT TESTED — no saved video |
| 03 Survives refresh | PASS | NOT TESTED |
| 04 Survives sign-out/sign-in | PASS — found and fixed disabled-login bug | NOT TESTED |
| 05 Survives application restart | PASS — new server/adapter, same disk state | NOT TESTED |
| 06 Metadata matches job | PASS — identity/provider/status/timestamps checked | NOT TESTED |
| 07 Unauthorized private access denied | PASS — 404 after logout | NOT TESTED |
| 08 Missing/corrupt file error | PASS — API missing-file error and visible browser decode error | NOT TESTED |

Additional fixture checks: byte-range request returns 206 and requested bytes; mobile layout has no horizontal overflow; full-frame containment; no browser JavaScript errors. Missing-media errors retain the job record. Browser validation detects decode failures; the server does not perform comprehensive codec/corruption validation at ingestion.

Evidence:

- [Automated test output](evidence/blog009/automated-tests.txt)
- [Read-only live readiness](evidence/blog009/live-readiness.json)
- [Browser persistence results](evidence/blog009/fixture-results.json)
- [Desktop library](evidence/blog009/saved-video-desktop.png)
- [Mobile library](evidence/blog009/saved-video-mobile.png)
- [Corrupt-file feedback](evidence/blog009/corrupt-video-error.png)

Commands from the Documents checkout:

```powershell
node --test test
node scripts/check.js
node --use-system-ca --use-env-proxy scripts/audit-mdcc-readiness.cjs
# Set MDCC_PLAYWRIGHT_PATH to the installed Playwright package path.
node scripts/verify-video-library.cjs
```

The browser test requires Playwright and Microsoft Edge. This run used the desktop runtime bundle 26.1119.11507. The fixture was generated locally with FFmpeg testsrc, libx264, yuv420p and faststart; its 2-second duration is deliberately not a generation-duration test. The existing job duration field requests five seconds, and provider output duration may differ. No duration verification claim is made.

## F. Kling

PARTIAL — Credentials are present and match the configured server API base; no authenticated provider verification was repeated in this run. Model configured: Motion Control 2.6, 720p, video orientation, original audio off. Public official documentation still describes this endpoint and image-plus-motion inputs. Account entitlement/remaining API balance is NOT TESTED. The reported 600 credits are an owner budget, not a measured API balance.

Endpoints: MDCC `kling-create` submits once; `kling-status` lists persisted jobs/readiness; `kling-sync` uses the external task identifier to query and collect. The provider contract is `POST /motion-control/kling-2.6` and `GET /tasks?external_task_ids=...`. Completed MP4s are copied into private storage rather than retained as temporary playback links. Collection is explicit, not a background worker. Repeated same-ID submissions are deduplicated; uncertain submissions are recovered through lookup, not automatic paid retries.

PLANNED — One controlled test: owner selects one approved JPEG/PNG character image and one approved continuous five-second MP4 via File Explorer. Full head, hands and upper-body framing; neutral owner-approved prompt; 720p, no original audio. Files and final prompt have NOT been selected or approved. Resolve migration readiness and verify private-storage permissions before presenting the selected configuration for explicit owner approval. No placeholder is an approved production reference.

Cost: exact current account charge is NOT VERIFIED. Do not equate consumer credits, API units and dollars. A dated provider update mentions rates, but that is insufficient to quote the current account charge. Confirm the account-specific quote/balance before approval. **Kling calls: 0. Credits consumed by this run: 0. Paid generation: NOT TESTED.**

Official references reviewed: [Motion Control 2.6](https://kling.ai/document-api/api/video/motion-control/2-6), [dated API update](https://kling.ai/document-api/updates/api?date=2026-02-11). No live generation or account capability is inferred from documentation.

## G. UX

COMPLETED — Three focused improvements:

1. Lead navigation with Create ASL video, Saved videos / Review, and ASL lessons; retain community routes as secondary links rather than rebuild the landing page.
2. Preserve the full signing frame and mobile control layout. No cropping, animation theme, character/persona defaults or new imagery is introduced.
3. Show understandable migration, playback and generation/review states; fix re-login after logout. Keep ASL accuracy separate from publication approval.

PARTIAL — Existing focus outlines and native labelled form controls remain. Mobile overflow/full-frame behavior was tested; this is not a full keyboard, screen-reader or Deaf-user usability audit. Future work: structured fluent-Deaf-reviewer sign-off, lesson organization, and testing with MDCC staff. Published-media lessons are not automatically language-verified.

## H. Problems

BLOCKED — Live end-to-end proof requires migration 003 and an existing saved video or owner-approved test-media upload. No stored production video exists. Creating production fixture data was intentionally not substituted for missing approved assets. Intel backend source and backup verification are missing. Exact Kling cost/entitlement and approved inputs remain unknown. Transactional publication, separate persisted ASL verification, process-crash recovery and automatic result collection remain open design work.

## I. Next Actions

1. Owner/authorized administrator applies existing migration 003; rerun the read-only audit.
2. Verify backup/restore and upload limits. Supply an approved existing test MP4 for a live persistence test without generation, or explicitly approve a test-only upload.
3. Repeat the eight checks against the actual SQL/storage deployment, retaining evidence.
4. Select the actual character/motion references in the app, confirm provider cost, and obtain explicit approval for exactly one short generation. No automatic paid retries.
5. Review signing with a fluent Deaf reviewer before reliance/publication. Review the local diff before any merge or deployment.

## J. Authorship

Owner decisions: existing MDCC purpose, neutral visual direction, focus on Deaf staff/community, repository and environment ownership, private media requirement, 600-credit ceiling, no paid call without approval, and the Blog 009 audit scope. The owner previously reported successful local launch.

Codex assistance: independent code/configuration audit, read-only database queries, comparison of architecture options, scoped code/test changes, synthetic local fixture generation, browser verification and documentation. This checkpoint does not claim the owner performed the automated checks, that synthetic test bars are ASL, or that a live generation/deployment succeeded.
