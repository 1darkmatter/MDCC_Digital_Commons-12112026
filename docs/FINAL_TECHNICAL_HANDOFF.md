# MDCC Digital Commons — final technical handoff

David Magnabosco · Penn State DMD-400 · December 9, 2026
Version **1.3.0** · branch **codex/mdcc-video-library** · exhibition deadline December 11, 2026

## Closeout decision

The project is frozen as a demonstrable administrative capstone prototype, not a completed commercial platform. No new paid generation is needed for technical closeout. Live Kling generation is **BLOCKED — PROVIDER RESOURCE AVAILABILITY**. The known API rejection is HTTP 429 / code 1102. The owner accepts this external limitation.

The canonical working directory is `C:\Users\dvmag\Documents\GitHub\MDCC_Digital_Commons-092626`. Work started from committed baseline `ad28958`; all existing authorized uncommitted source, tests, Blog 009 documentation and evidence were retained. The final local commit is identified by `git log -1 --oneline` and the completion report. No push, merge or deployment is part of this handoff.

## Purpose and audience

MDCC Digital Commons explores an ASL-first community media platform for the Maryland Deaf Community Center. Its existing public interface presents community information; its protected administrator workflow organizes references, CSV scene drafts and videos for review and publication. The prototype supports Deaf-centered creativity and visual communication. Generated signing is experimental and requires a fluent Deaf ASL reviewer before linguistic or educational accuracy can be claimed. Administrative approval is permission to publish, not linguistic certification.

## Current implementation

- Browser interface: existing HTML, CSS and JavaScript, with native video controls, full-frame playback and responsive admin controls. Public branding, colors and navigation structure were preserved in final closeout.
- Node.js: native HTTP server; one environment-configured administrator; scrypt password verification, signed eight-hour HttpOnly/SameSite cookies, CSRF/origin checks and login throttling. HTTPS is required for a deployed service; localhost is the local demonstration path.
- Supabase PostgreSQL: persistent items, generation jobs, CSV batches and characters. Private `mdcc-media` Storage holds references and completed video bytes. SQL records hold object paths and metadata, not video bytes. Credentials stay server-side.
- Kling: `POST /omni-video/kling-4.0-flash`, explicit 5/10/15-second output selection, 720p, original reference audio and image/video reference IDs. The latest authorized attempt used five seconds. `kling_motion` remains the existing database engine identifier for compatibility; the notes/UI identify the actual requested model.
- Local route: Python 3.10+ standard-library worker, ComfyUI on localhost, configured API-format workflow/node mappings and the separate worker token. No local model generation was executed for this freeze.

## Installation and startup

Use the canonical directory, not an older downloaded copy. The final checks used **Node.js v26.14.0** on Windows. The launcher uses system CA and environment proxy flags; older Node releases may not support those flags even though the server's package minimum is Node 20.

```powershell
cd C:\Users\dvmag\Documents\GitHub\MDCC_Digital_Commons-092626
npm ci
npm run build
npm test
.\start-mdcc-local.cmd
```

On this already-installed workstation, only the last command is required to start the app. If another MDCC process occupies port 3000, stop that process before launching a second copy. A browser reload updates front-end resources; a backend edit requires restarting Node. Open `http://localhost:3000/#admin`. Stop a foreground server with Ctrl+C.

The launcher loads `.env`, then optional `.env.local` (later file overrides earlier values), sets port 3000 and starts `server.js` from its own directory. It does not run the GPU worker or automatically submit/collect paid jobs. `npm start` alone expects environment variables to have already been supplied by the host; it does not read `.env` automatically.

Use `.env.example` as a blank template for a fresh setup. Keep existing local secrets unchanged. Required variable names: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `WORKER_TOKEN`. Kling additionally uses `KLING_API_KEY` and optionally `KLING_API_BASE` (the Singapore endpoint). There is no default administrator password. The existing `scripts/make-secrets.js` generates values for new installations; do not run it to replace a working setup unnecessarily, and do not put generated values in documentation or Git.

**Existing database:** migration 003 is already applied according to the owner; both provider columns are independently reachable in this final check. Do not rerun migrations for this closeout. Fresh installations require separate, reviewed database provisioning using the schema/migration files. This handoff authorizes no schema changes.

## Administrative demonstration path

1. Sign in at Admin. Use the current administrator credentials privately.
2. Open Character Library to manage approved JPEG/PNG/WEBP references. The current live library is empty; upload/reuse behavior is verified in isolated tests.
3. In the CSV workspace, download the template, import a scene CSV, validate/edit a working copy, and save a draft. Original imported data is preserved. Character selection is supported in CSV rows. Batch execution is limited to the existing local H3 route; Kling CSV rows remain drafts. Do not queue production tests for the exhibition.
4. Open Create ASL video to demonstrate title, prompt, image, motion reference, output duration, consent and status handling. Stop before submission. The last live rejection is displayed with the provider resource explanation.
5. Open Saved videos and review to demonstrate the previously imported output (Job 1). Its status is private review, and its provenance is explicitly a manual import. Notes retain verified file measurements and screenshot-attributed model information.
6. Play/pause and seek using native video controls. Approval publishes through the existing MDCC media/community destinations; rejection keeps the stored file private. Neither action certifies ASL. Do not approve the existing video merely as a test.
7. Sign out when finished. Private video and admin endpoints require sign-in.

No direct social-media publishing, shared billing or multi-user approval system exists. Preparing content for external distribution is a proposed use case, not an integration claim.

## Evidence and verification matrix

PASS means success only within the stated scope. BLOCKED is an external dependency. NOT TESTED means no current end-to-end evidence. DEFERRED is excluded from final scope. Corrected failures are described below; none remain in the final automated suite.

| Area | Classification | Evidence and boundary |
|---|---|---|
| Build/package layout | PASS | `npm run build`; no compiled production artifact is implied. |
| Automated suite | PASS | 46 passed, 0 failed, 0 skipped; simulated repositories/providers. |
| Admin login/logout, session and CSRF | PASS — isolated | HTTP integration tests plus browser sign-out/sign-in. Live browser showed the protected sign-in page; no current production admin session was available. |
| Public/admin route protection | PASS — live | Anonymous admin endpoints return 401 and the private video returns 404. No browser console errors observed on live sign-in screen. |
| Dashboard/CSV/Character Library | PASS — isolated / NOT TESTED live mutations | Existing tests cover template/import/edit/save, validation, reference reuse, duplicate prevention and failures. Live CSV/characters tables are reachable and empty. |
| Four Supabase tables and provider columns | PASS — live read-only | Items: 4 observed; jobs: 3; CSV batches: 0; characters: 0. Both provider identification columns reachable. |
| RLS flags, unique index, grants, migration ledger | NOT TESTED — current catalog | Owner reports prior verification; no SQL administration channel available for a new catalog check. Do not infer catalog state from elevated service-key reads. |
| Anonymous database reads | PASS — scoped | Publishable-key reads returned no rows for jobs/CSV/characters. Jobs contains private records, so this verifies a meaningful anonymous isolation boundary; empty tables alone cannot prove policy coverage. |
| Private bucket and existing MP4 | PASS — live | Bucket private; public-object request denied; 3,058,583 bytes downloaded privately and checksum matched original supplied file. Job 1 is still review with a permanent storage object. |
| Live range retrieval | PASS | Private storage returned HTTP 206 with exactly 32 requested bytes. |
| Imported video's file properties | PASS — file inspection, earlier in this chat | 1280×720, 24 fps, 5.04 seconds, H.264/AAC. Producer metadata names Kling. Model is Kling 4.0 Flash / Adaptive per owner's result screenshot, not embedded model metadata. |
| Live saved record after previous server restarts | PASS — backend retrieval | Job 1 and bytes retained across earlier restarts and fresh repository instances. This is not a new authenticated browser lifecycle test. |
| Playback, seeking, refresh, logout/login, server restart | PASS — isolated browser | Eight disk-persistence checks plus seeking, range, mobile layout and keyboard checks. Synthetic test bars are explicitly NOT ASL and NOT a Kling result. |
| Full live browser playback/relogin/restart sequence | NOT TESTED — final cycle | Current live browser was signed out. Earlier owner playback reports are not substituted for a new measured sequence. |
| Review/reject/publish | PASS — isolated | Authorization, private rejection, publication and failure compensation tested. No production publication changes made. |
| Kling 4.0 Flash request implementation | PASS — contract/regression scope | Reference types, IDs, duration, bearer secrecy and error classification tested. |
| Actual successful Kling generation/collection | BLOCKED — PROVIDER RESOURCE AVAILABILITY | Earlier authorized Job 3 rejected HTTP 429/code 1102; no task ID or output. No paid requests in final closeout. |
| Imported video provenance | PASS | Job 1 labeled manual import; never counted as successful MDCC API generation. Job 2 remains unconfirmed history; Job 3 is failed. |
| Local ComfyUI generation | BLOCKED / NOT TESTED end-to-end | Local ComfyUI endpoint unreachable during final check. Worker configuration/node mapping passed `Worker` initialization using Python; no jobs claimed. Worker implementation retained; no generation claim. |
| Accessibility | PASS — scoped / NOT TESTED full audit | Keyboard skip target, labeled controls, visual status, native video controls, full signing frame, 390px no-overflow and desktop inspection. No WCAG conformance or Deaf-user study claimed. |
| Backup availability and restore | NOT TESTED | Owner-acknowledged limit. SQL backups and storage-object backups are separate responsibilities. |
| Team accounts/shared subscription/social automation | DEFERRED | Design opportunities only, intentionally not implemented. |

Evidence: [automated tests](evidence/final/automated-tests.txt), [build](evidence/final/build.txt), [isolated browser results](evidence/final/fixture-results.json), [live read-only checks](evidence/final/live-readonly.json), [security scan](evidence/final/security-scan.json). Fixture screenshots in the same directory are labeled synthetic and must not be used as generation evidence.

## Corrections included in the final checkpoint

The commit includes the accumulated authorized work since `ad28958`: database-readiness checks; independent configuration reporting; explicit Kling failure/recovery messages; 4.0 Flash request format; persistent video library metadata; private storage error classification; and improved admin navigation/full-frame responsive video presentation.

Final-cycle corrections:

- Manual imports no longer display a blanket generation-completed claim.
- Known code 1102 history produces a clear provider-resource notice. Failures do not become success states; checking status never submits a new paid job.
- A public-listing failure during approval attempts to return the job to private review and reports failure rather than success.
- The keyboard skip link focuses the current main section without navigating to Home.
- HTML/JS/CSS revalidate so browser reloads do not keep hour-old scripts; the static cache version was advanced.
- Added the missing blank environment template and respected native hidden-control visibility (including unavailable installation controls).
- The browser corruption test now uses a fresh authenticated fixture session and an actual playback attempt; Chromium had retained decoded media across reload. It asserts a decoder error and visible feedback rather than weakening the check.

## Security and operating limits

The final worktree scan checked actual configured secret values in memory and credential/signed-link patterns without printing secrets. No configured secrets or private signed URLs were found in the prospective checkpoint. `.env`, `.env.local` and `worker/worker_config.json` remain ignored; no real reference image or downloaded production MP4 is included. Existing tracked public branding assets and the explicitly synthetic test video are retained. This is a worktree review, not a certification of all Git history.

The repository already contains 800 tracked dependency files. They were left intact to preserve the owner baseline; `.gitignore` prevents new dependency files being added accidentally. `npm ci` is the reproducible installation path. No dependency cleanup/refactor was introduced during freeze.

Publication still uses separate database operations. Compensation reduces a known failure case, but an ambiguous timeout/crash can require administrator reconciliation of the job and public listing. Cross-operation transactions, worker leases, durable webhook/background collection and a complete production security audit remain future work. Unknown paid submissions must not be blindly resubmitted. Reference dimensions/frame rate are documented, while server validation currently checks file type/size rather than fully decoding uploaded media; provider validation remains authoritative. No ffmpeg dependency was added to the deployed app.

The app exposes only allowlisted static paths. Database secrets and temporary signed reference links stay server-side. Published videos intentionally become accessible through the supported application playback route; the underlying bucket stays private. Existing review media was not published during tests.

## Presentation alignment and scope freeze

**Implemented/verified in stated scope:** single-admin content management, reference/CSV workflow, saved output architecture, private storage retrieval, review controls and visual feedback.

**Implemented but not successfully live exercised:** the full MDCC provider-success-to-library chain and local ComfyUI generation. The imported example illustrates an externally generated result, not that chain.

**Blocked:** live paid Kling generation by API resource availability. Resolving it is not a condition for capstone closeout, and no purchase is requested.

**Proposed community uses:** announcements, storytelling for children/teenagers, educational and entertainment content, community events and preparation for social distribution. These are creative use cases, not newly delivered application modules or research results.

**Future opportunities:** multiple administrators/roles, subscription sharing, collaboration, social integrations, broader linguistic evaluation, backup/restore practice and stronger transactional recovery. None is in final scope.

No push, merge, deployment, new migration, purchase, new paid generation or public release is authorized by this checkpoint. Those actions require separate owner approval. Development is frozen after the local commit.

## Files in the checkpoint

Source: `kling-api.js`, `kling.js`, `repository.js`, `server.js`, `public/assets/app.js`, `public/assets/app.css`, `public/sw.js`. Tests: `test/kling-api.test.js`, `test/kling.test.js`, `test/repository.test.js`, `test/server.test.js`, `test/support/disk-repo.cjs`, `test/fixtures/test-bars.mp4`. Tooling: `scripts/audit-mdcc-readiness.cjs`, `scripts/verify-video-library.cjs`, `start-mdcc-local.cmd`, `.env.example`, `.gitignore`. Documentation: README, current Kling guide, final handoff, Blog 010 checkpoint, preserved Blog 009/database-decision documents and their evidence. `git show --stat HEAD` is the authoritative committed-file inventory.
