# MDCC database decision — November 20, 2026

Status: COMPLETED assessment; PARTIAL live readiness. Decision recorded before implementation.

## Existing findings

The Documents checkout is on `codex/mdcc-video-library`, starting at `ad28958`. The initial suite passed 42 tests with zero failures. Only `.gitignore` and `start-mdcc-local.cmd` were untracked. Environment files are ignored. Node uses `repository.js` to access Supabase PostgREST and private Storage with a server-only key. No MySQL driver or second MDCC database adapter exists. Authentication is one environment-configured administrator using scrypt and signed HttpOnly cookies with CSRF protection, not a SQL user table. Multi-user/admin SQL records are not implemented.

The November 20 read-only check successfully reached items, generation jobs, CSV batches and characters. Jobs, CSV batches and characters returned zero rows. The `mdcc-media` bucket exists and is private. Migration 003 is NOT installed: selecting `provider_external_id` returns PostgreSQL 42703. The previous DNS failure was not reproduced in this check. Reachability does not prove upload permission, backups, playback or applied constraints. No remote data or schema was changed.

## Intel assessment

Search scope: local repositories under Documents/GitHub and Downloads/Project, plus named Intel dashboard exports in Downloads. No Intel PHP API, schema dump, migration scripts, private configuration or backup scripts were found in that scope. Five HTML dashboard exports reference PDO in text but contain no PHP tags or fetch calls; these are not evidence of operational backend code. A read-only attempt to open https://intel.magnabos.co/ was inaccessible to the research tool; live authentication/health remains NOT TESTED.

The handoff reports PHP/PDO MySQL on cPanel with Directory Privacy. These are owner-provided historical facts, not independently verified implementation. Prepared statements, private configuration outside the web root, bounded connections, versioned migrations, explicit validation and tested backups are compatible patterns. Actual pooling, query binding, initialization, error handling, record retrieval and backup implementation cannot be audited without the PHP API and sanitized schema. Never copy PHP into Node, copy creator data, or reuse Intel's credentials/database/user.

## Recommendation

Keep Node + Supabase PostgreSQL + private Storage. Supabase is necessary for the current adapter, but not an architectural requirement forever. MDCC now has an operational read-only SQL connection; changing to MySQL is not justified by current evidence. No MySQL database or user will be provisioned. If a later hosting requirement makes MySQL necessary, implement a dedicated Node adapter with parameterized queries and a bounded pool, a separate MDCC database/user with least privileges, approved TLS/private connectivity, and a separate private-media storage design. This requires a new decision and migration rehearsal.

## Schema and metadata

Preserve existing tables: `mdcc_items`, `mdcc_generation_jobs`, `mdcc_csv_batches`, `mdcc_characters`. Apply the existing additive migration 003 through authorized SQL access when available. No speculative migration is proposed in this checkpoint.

One stored video currently belongs to one job. Required logical metadata maps as follows:

| Logical field | Existing storage / representation |
|---|---|
| video_id | generation_jobs.id, same identity as job until multiple outputs are supported |
| job_id | generation_jobs.id |
| provider | engine (`kling_motion` or `local_h3`) |
| storage_path | output_file (private object path, never a temporary provider URL) |
| generation_status | derived: saved output means completed; otherwise current execution status |
| review_status | derived: review=pending, published=approved, failed with output=rejected; no output=not_ready |
| created_at / updated_at | existing timestamps |

Expose explicit logical statuses in the authorized library response, without returning the storage path to the browser. Storage remains authoritative for bytes; SQL contains metadata only. Separate persisted review/language verification records and multi-output assets are future requirements, not claims of this build. Do not equate publication approval with ASL verification.

## Backup, migration and rollback

Before any production migration, verify a restorable database backup and an independent private-storage backup/object inventory. Do not assume database backups include video bytes. Retain record IDs, provider identifiers, object paths and hashes where available; encrypt backups and restrict access. Perform a restore rehearsal and verify referenced objects exist. Existing backup policy and restore success are NOT TESTED.

Migration plan: verify target project; back up; apply existing 003; check both provider columns and unique external-ID index; verify private bucket; test existing media or an explicitly authorized test fixture; only then authorize one paid generation. Database administration access and owner execution/approval are required at that boundary. This run performs no live migration or paid call.

Rollback: retain a copy of environment configuration privately; revert the application commit if needed. Leave additive provider columns and existing objects intact. Do not drop columns, delete assets, or revert stored job state during a code rollback. If a future MySQL migration is approved, use a separate target, reconciliation and a controlled cutover, retaining the original service for rollback.

## Remaining risks

Approval currently changes job status and inserts a public item in separate operations; a database failure can leave partial publication metadata. This needs a transactional design before a production reliability claim. Worker recovery after a process crash and automated provider-result collection are not implemented. Existing tests use injected storage; they are not live SQL persistence proof.
