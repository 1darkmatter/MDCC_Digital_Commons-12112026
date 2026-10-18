# MDCC CSV administration update

Prepared October 18, 2026, from repository commit `faf2cbc`.

## Install or upgrade

1. Back up the existing database and keep the previous application ZIP.
2. For an existing installation, run `migrations/001_csv_batches.sql` in the Supabase SQL Editor before deploying. For a new installation, run the complete `schema.sql` instead. The migration adds private CSV drafts and job metadata without replacing existing content or jobs.
3. Upload the provided ZIP to GoDaddy Node.js Hosting. `package.json` and `server.js` are at its root. Preserve the existing Supabase URL, server secret, administrator credentials, session secret, worker token, and private `mdcc-media` bucket. No secrets are included in the ZIP.
4. Run the configured build command (`npm run build`) and start (`npm start`). `/health` should report `api:true` once the server configuration is present; this alone does not verify database reachability. Sign in and load the draft list to check the migration.
5. In Admin, download the template, replace its example content and reference filenames, and upload your UTF-8 CSV. Inspect the preview, edit the working copy, and validate it. Save creates a separate immutable draft revision; the original upload remains downloadable. Open a saved draft to reload it. Download working copy exports your edits without changing the original file.
6. To submit a compatible draft, attach the approved images whose filenames match `character_reference`, then choose **Queue saved CSV draft**. Refresh Avatar studio to follow the existing generation and publication review process.

## CSV contract

The ten columns are `scene_id,title,engine,character,prompt,motion_reference,character_reference,aspect,duration,notes`. Column order may vary. Human-readable headers and `SceneID` are accepted. Header names must be unique; scene IDs must be unique within a file.

Uploads support quoted commas, embedded quotes, multiline fields, Unicode, UTF-8 BOM, and CR/LF/CRLF line endings. The limit is 1 MB and 200 data rows. Original UTF-8 content is retained exactly. Prompts, character labels, references and notes are supplied by the administrator; no character or styling text is appended.

Draft validation is independent of execution readiness. Drafts allow `local_h3` and `kling_motion`, aspect `16:9`, `9:16`, or `1:1`, and integer duration 1–30 seconds. The current existing worker can queue only `local_h3` rows with one uploaded image per row, no motion-video reference, and duration 5, 10, or 15 seconds. Images can be shared across rows. These are existing worker limits, not external dependencies needed to edit or save CSVs. Unsupported runtime rows remain usable drafts with specific readiness messages.

## Reliability and access

CSV APIs reuse the existing admin session and CSRF checks. Sources are in a private RLS-enabled database table; reference images use the existing private storage bucket. Public pages and service-worker caches do not expose draft data.

Repeated saves of identical source/original/filename reuse the same draft. Repeated submission of that saved draft returns its existing job IDs. Database locks, an atomic multi-row insert and a unique batch/scene constraint protect submission. Upload or insert failures clean up attempted media and release the lock when the server can confirm that no jobs were committed. A retry recovers committed job IDs after a failed final metadata update.

An intentionally revised CSV is a new draft and may be submitted as a new run. Deduplication is per saved draft, not a global ban on reusing scene IDs across different revisions.

If a process dies while a batch is submitting, or database connectivity makes the commit state uncertain, it can remain locked. After confirming no submission is still active, inspect `mdcc_generation_jobs` for that `csv_batch_id`. A retry recovers existing jobs. If there are no jobs, an administrator may reset that batch's `submitting` flag and retry; inspect `refs/csv-<batch-id>/` for orphaned media from the interrupted attempt. There is no automatic lock expiry. Existing worker crash recovery remains as described in README.

## Verification and limits

The integrated repository passed 32 Node tests, package build validation, JavaScript syntax checks, and a headless Edge browser workflow covering actual file selection, preview, edit, save, reload, readiness, queueing, duplicate prevention, errors, logout, and desktop/mobile layout. HTTP tests use an in-memory repository. Existing content creation, worker claim, private media, review and publication regression tests still pass. Expected simulated failure logs are part of those tests.

The Supabase SQL migration, production GoDaddy deployment, actual storage service, live credentials, and GPU/provider execution have not been exercised. Queued means accepted for the existing worker; it does not mean generated or approved. Kling execution and motion-video mappings are not implemented in this update. The package contains no provider credential, model, workflow, character profile, or imported generation artwork.

Run `npm test` and `npm run build` to repeat repository checks. The release ZIP excludes Git metadata, local browser QA scripts, screenshots, temporary staging copies, logs and credentials. Deployment to production is a separate step; opening or merging a pull request does not apply the database migration.
