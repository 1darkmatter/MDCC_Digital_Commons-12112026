# Blog 009 — final migration 003 readiness

Date: November 20, 2026. Repository: `C:\Users\dvmag\Documents\GitHub\MDCC_Digital_Commons-092626`.

**Decision: CONDITIONALLY READY; NOT CLEARED FOR PRODUCTION EXECUTION.** Migration 003 is compatible with the exposed schema checked today. Administrator catalog/security checks and backup confirmation below are still required. No production SQL, upload, Kling request, commit, merge or deployment was performed. Application code and migration files were not changed in this readiness pass. Prior Blog 009 local changes remain uncommitted.

## 1. Evidence and compatibility

Read-only PostgREST column probes and authenticated OpenAPI metadata at 2026-11-20 21:03 UTC confirmed:

| Item | Result |
|---|---|
| public.mdcc_generation_jobs | Present; id is reported as bigint primary key |
| id, engine, output_file, status, csv_batch_id | Present |
| provider_external_id | Missing, PostgreSQL 42703 |
| provider_task_id | Missing, PostgreSQL 42703 |
| CSV relationship | OpenAPI reports csv_batch_id → mdcc_csv_batches.id |
| items, csv_batches, characters | Present in exposed schema |
| generation jobs | No rows found by limit-1 query at this check |
| private Storage | Prior same-day read-only audit confirms mdcc-media exists, public=false |
| live index definitions, RLS flags/policies, grants, triggers | NOT VERIFIED through available REST metadata |
| live migration ledger | NOT VERIFIED; numbered local SQL files do not prove recorded application |

Evidence: [schema metadata](evidence/blog009/migration-schema-readonly.json), [earlier readiness check](evidence/blog009/live-readiness.json). Empty job rows are a point-in-time observation, not permission to overwrite anything. No credential values are included.

The local `schema.sql` and migrations 001/002 enable RLS on the four MDCC tables without adding public access policies. That describes source intent, not independently verified live policy state. Reviewed migration SHA-256: `A467EB1C24F3F5F403EFB8B4064C3AD426060658F7300D541FF25E54FC31FE6E`. The actual migration 003 adds two nullable text columns and a unique partial index. It adds no foreign key, default, NOT NULL constraint, row update, bucket, grant or policy. Existing rows would retain NULL provider identifiers. Migration 002 is part of the application installation sequence, but its Character Library table is not a direct SQL dependency of 003; the jobs table is the direct dependency. Migration 001's engine/scene/CSV additions remain application dependencies.

## 2. Required corrections and repeat safety

No mandatory DDL correction is established from the accessible live schema. Keep the existing migration file unchanged pending preflight. Add bounded lock/statement timeouts when applying it, as shown below.

**Repeat execution is conditional, not blindly guaranteed:**

- `ADD COLUMN IF NOT EXISTS` does not repair an existing column with a wrong type, nullability or default. Stop if either existing provider column is anything other than nullable text with no default.
- `CREATE UNIQUE INDEX IF NOT EXISTS` skips a same-named relation; it does not certify the index definition. Stop if `public.mdcc_provider_external_id_idx` belongs to another table, is invalid/not ready, is nonunique, has extra keys/includes/expressions, or lacks the `provider_external_id IS NOT NULL` predicate. Do not automatically drop or rename it.
- A correct repeat preserves identifiers; duplicate non-NULL identifiers would make creation fail if the correct unique index is absent. Do not deduplicate real jobs automatically. Multiple NULL values are deliberately allowed.
- ALTER TABLE and ordinary CREATE INDEX acquire locks. The zero-row observation suggests little indexing work, but does not eliminate contention. Stop job submissions/collectors and use a quiet window. Do not substitute CREATE INDEX CONCURRENTLY inside this transaction.
- DDL is transactional. The current file's NOTIFY occurs after COMMIT; a notification failure does not undo committed DDL. Reissue only NOTIFY after verification rather than assuming the migration failed.

PostgreSQL explicitly documents the same-name caveat for IF NOT EXISTS and the transaction restriction on concurrent indexing. [CREATE INDEX reference](https://www.postgresql.org/docs/current/sql-createindex.html).

## 3. Administrator preflight — READ ONLY

Run this in the intended Supabase project's SQL Editor with an authorized administrator. Confirm the selected project against the local SUPABASE_URL privately. Do not post keys or connection strings. Save sanitized query results outside public files. This block is read-only and has NOT been run by Codex.

```sql
begin transaction isolation level repeatable read read only;
set local statement_timeout = '30s';

select current_database(), current_user, version();

-- Expect four ordinary MDCC tables. RLS should be enabled on each.
select n.nspname, c.relname, c.relkind,
       c.relrowsecurity, c.relforcerowsecurity,
       pg_get_userbyid(c.relowner) as owner
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public'
  and c.relname in ('mdcc_items','mdcc_generation_jobs',
                   'mdcc_csv_batches','mdcc_characters')
order by c.relname;

-- Save the full jobs-column inventory, including defaults and nullability.
select column_name, data_type, udt_name, is_nullable, column_default,
       is_identity, identity_generation
from information_schema.columns
where table_schema='public' and table_name='mdcc_generation_jobs'
order by ordinal_position;

-- Includes the PK, checks and existing CSV FK. 003 should not change these.
select conname, contype, convalidated, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid='public.mdcc_generation_jobs'::regclass
order by conname;

-- Detect even a non-index relation occupying the intended index name.
select n.nspname, c.relname, c.relkind
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname='mdcc_provider_external_id_idx';

select i.relname as index_name, t.relname as indexed_table,
       x.indisunique, x.indisvalid, x.indisready,
       pg_get_indexdef(x.indexrelid) as definition,
       pg_get_expr(x.indpred,x.indrelid) as predicate
from pg_index x join pg_class i on i.oid=x.indexrelid
join pg_class t on t.oid=x.indrelid
join pg_namespace n on n.oid=i.relnamespace
where (x.indrelid='public.mdcc_generation_jobs'::regclass)
   or (n.nspname='public' and i.relname='mdcc_provider_external_id_idx')
order by index_name;

-- Review policies, including broad storage policies that may cover this bucket.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where (schemaname='public' and tablename in
 ('mdcc_items','mdcc_generation_jobs','mdcc_csv_batches','mdcc_characters'))
 or (schemaname='storage' and tablename in ('objects','buckets'))
order by schemaname,tablename,policyname;

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema='public' and table_name in
 ('mdcc_items','mdcc_generation_jobs','mdcc_csv_batches','mdcc_characters')
order by grantee,table_name,privilege_type;

-- Include column grants; a new column can inherit broad table-level access.
select grantee,table_name,column_name,privilege_type
from information_schema.column_privileges
where table_schema='public' and table_name='mdcc_generation_jobs'
order by grantee,column_name,privilege_type;

select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id='mdcc-media';

select count(*) as jobs,
       count(*) filter (where output_file is not null) as saved_videos
from public.mdcc_generation_jobs;

-- Unexpected user triggers require review before changing the table.
select tgname, pg_get_triggerdef(oid) as definition
from pg_trigger
where tgrelid='public.mdcc_generation_jobs'::regclass and not tgisinternal;

select to_regclass('supabase_migrations.schema_migrations') as cli_history_table;
commit;
```

If a required relation is missing, the block may abort: issue `ROLLBACK;`, stop and resolve the dependency. Do not run the full baseline schema as a repair shortcut. If the CLI history table exists, inspect it separately with `SELECT * FROM supabase_migrations.schema_migrations ORDER BY version;`. Keep statement bodies/private historical details out of public reports. If it does not exist, check the project's deployment/SQL Editor history with its owner. Do not invent a ledger entry or mark 001/002/003 applied based solely on filenames. Existing schema can result from manual SQL; ledger absence alone is not proof of failure.

If provider_external_id already exists at time of preflight, also run this read-only query (do not run it when the column is absent):

```sql
select count(*) as duplicate_identifier_groups
from (
  select provider_external_id
  from public.mdcc_generation_jobs
  where provider_external_id is not null
  group by provider_external_id having count(*) > 1
) d;
```

Expected: zero. Check column types before running this query. Stop for any unreviewed collision, missing RLS, broad client policy, duplicate identifiers, unexpected dependency or unknown target project. No policy/grant changes are bundled with this migration.

## 4. Minimum permissions and storage security

Application needs versus current credential:

| Resource | Functional minimum for existing code |
|---|---|
| public schema | USAGE |
| mdcc_generation_jobs | SELECT, INSERT, UPDATE; no DELETE, TRUNCATE, DDL or ownership required |
| mdcc_csv_batches | SELECT, INSERT, UPDATE |
| mdcc_characters | SELECT, INSERT |
| mdcc_items | SELECT, INSERT, DELETE (publication/content administration) |
| sequences backing generated job/item IDs | USAGE as required by the deployed sequence/default implementation; determine names from catalog, do not grant ALL sequences |
| mdcc-media through Storage API | create new objects, read/range-read, create signed read links, delete only owned upload-cleanup objects |
| schema administration | none for runtime; separate authorized table owner/admin for migration |

The migration executor must own the jobs table (or be authorized to act as its owner/admin) and have the necessary USAGE/CREATE rights in public for index creation. Do not grant runtime DDL rights to achieve this. No application access is needed to Intel tables/users, auth admin APIs, unrelated buckets, migration ledgers or CREATE/ALTER/DROP operations. No database credential belongs in browser code. The present adapter uses `SUPABASE_SECRET_KEY`, which has elevated service-role access and bypasses RLS; it is broader than the functional minimum. A separate key helps rotation but does not by itself create a table-scoped least-privilege role. [Supabase API-key semantics](https://supabase.com/docs/guides/getting-started/api-keys).

Do not change grants or swap this key for a publishable key as part of 003: that would require a separately tested authorization design. Custom Node admin sessions are not Supabase Auth sessions and cannot be assumed to satisfy `auth.uid()` policies. With the current design, app authorization is enforced by Node. Anonymous/browser Supabase clients should have no effective read/write access to private MDCC tables or media, whether achieved through RLS plus existing grants or restricted grants; verify both, including PUBLIC grants/role inheritance where applicable. Table-level grants alone are not proof that RLS permits access.

Keep `mdcc-media` private. Normal app uploads use non-upsert POSTs; downloads proxy bytes through authorized Node routes. Cleanup uses Storage API deletion, not direct SQL DELETE against storage.objects. Future restrictive Storage policies must scope all operations to this bucket and approved prefixes; preserve required SELECT for signing/download and DELETE for cleanup. No public policy is needed for Kling: the app generates temporary signed input links. Such links grant temporary bearer access to their holder. [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

Verify bucket MIME allowlist supports JPEG/PNG references and video/mp4 outputs, and effective project/bucket limits support the intended file. The Node cap is 100 MB for motion references and 200 MB for output; a null bucket limit is not proof that account/project limits permit 200 MB. Neither upload nor signing permissions were tested by these read-only checks.

## 5. Exact application procedure — STOP UNTIL AUTHORIZED

1. Confirm the correct project, read-only preflight results and reviewed migration file. Record its hash locally: `Get-FileHash .\migrations\003_kling_tasks.sql -Algorithm SHA256`.
2. Confirm a recent restorable SQL backup and a separate media-object backup/inventory. SQL backups do not include Storage object bytes. [Backup scope](https://supabase.com/docs/guides/platform/backups).
3. Stop new job submissions, local H3 workers and collection actions for the maintenance window. Leave existing records/media intact. Review the current count again if there has been a delay.
4. Obtain owner authorization for this production DDL. In SQL Editor as the authorized table owner/admin, run the following bounded equivalent of migration 003. These timeouts are operational safeguards; the DDL is unchanged. This block has NOT been executed.

```sql
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
alter table public.mdcc_generation_jobs
  add column if not exists provider_external_id text;
alter table public.mdcc_generation_jobs
  add column if not exists provider_task_id text;
create unique index if not exists mdcc_provider_external_id_idx
  on public.mdcc_generation_jobs(provider_external_id)
  where provider_external_id is not null;
commit;
notify pgrst, 'reload schema';
```

5. On a lock/statement/permission/duplicate error, stop and issue `ROLLBACK;` if the session is still in a failed transaction. Do not keep retrying, increase privileges, remove constraints, or kill other sessions automatically. Diagnose contention or schema mismatch. Do not assume a result saying “No rows returned” proves the intended definition exists.
6. Run postflight below. Compare existing constraints, policies, grants and row counts to the paused baseline. If definition checks fail, leave submissions stopped and investigate.
7. Run `node --use-system-ca --use-env-proxy scripts/audit-mdcc-readiness.cjs` from the Documents checkout. Expect migration003.reachable=true, other table reads successful, bucket public=false. An admin `GET /api?action=kling-status` should report migration_ready=true. This app probe checks column visibility only: it does not certify the unique index or RLS. If the SQL columns exist but REST is stale, rerun only `NOTIFY pgrst, 'reload schema';` with authorization and recheck.
8. Record who applied it, timestamp, target, migration hash, pre/post evidence and any actual migration-tool ledger entry. Re-enable normal operations only after checks pass. Do not submit Kling as part of migration verification.

## 6. Postflight queries — READ ONLY

```sql
begin transaction read only;
select column_name, data_type, udt_name, is_nullable, column_default
from information_schema.columns
where table_schema='public' and table_name='mdcc_generation_jobs'
 and column_name in ('provider_external_id','provider_task_id')
order by column_name;
-- Expect exactly two rows: text/text, YES, NULL default.

select i.relname, x.indisunique, x.indisvalid, x.indisready,
       x.indrelid::regclass as indexed_table,
       pg_get_indexdef(x.indexrelid) as definition,
       pg_get_expr(x.indpred,x.indrelid) as predicate
from pg_index x join pg_class i on i.oid=x.indexrelid
where x.indexrelid=to_regclass('public.mdcc_provider_external_id_idx');
-- Exactly one valid/ready UNIQUE btree index on jobs(provider_external_id),
-- no additional keys/includes, predicate provider_external_id IS NOT NULL.

select count(*) as jobs,
       count(*) filter (where output_file is not null) as saved_videos,
       count(*) filter (where provider_external_id is not null) as external_ids,
       count(*) filter (where provider_task_id is not null) as provider_tasks
from public.mdcc_generation_jobs;
-- Jobs/media counts match paused baseline. Newly added values are NULL;
-- on a repeat, previously populated identifiers must remain unchanged.

select relname,relrowsecurity,relforcerowsecurity
from pg_class where oid='public.mdcc_generation_jobs'::regclass;
select id,public from storage.buckets where id='mdcc-media';
commit;
```

Rerun the preflight constraints/policies/grants queries and compare saved results. 003 must not introduce grants, policies, FKs or a public bucket. Verify duplicate rejection in a disposable staging database if a behavioral insert test is desired; do not inject real paid-task IDs into production to test uniqueness.

## 7. Rollback and recovery

- **Before COMMIT:** transaction failure rolls back its DDL; explicitly ROLLBACK an aborted session. Verify column/index state before retrying. Pre-existing objects are not removed by a failed attempt.
- **After COMMIT, no data loss:** preferred rollback is application-only. Keep additive nullable columns/index and existing identifiers/media. Restore the previously working application code/configuration privately; do not overwrite the current uncommitted work with a hard reset. Leave Kling disabled if readiness is uncertain.
- **Do not automatically DROP columns/index.** Once populated, provider IDs support deduplication and task recovery; dropping them can lead to duplicate paid submissions. Even before population, an object may predate this run. A destructive rollback requires separate authorization, dependency/usage review, baseline comparison and a restorable backup. No destructive rollback SQL is supplied for routine execution.
- A schema-cache notification failure is not a reason to restore the database. A full backup restore can overwrite unrelated new data and requires its own recovery decision, not a migration retry.
- A stored object and its SQL pointer are separate resources. Do not delete bucket contents to undo this additive migration.

## 8. Video/job association

One saved output currently belongs to one row in `mdcc_generation_jobs`: `id` is both job_id and logical video_id. `engine` records provider route; `output_file` stores a private object path such as `videos/<job-id>-<random>.mp4`. The upload/collection code writes the object first, then conditionally updates the same job from running to review with output_file and updated_at. The library selects jobs with non-NULL output_file. Browser playback uses `/api?action=video&id=<job-id>`, not a provider result URL or exposed storage path.

`status=review` means private pending review, `published` permits public playback, and a rejected saved result uses failed with an error. The API derives completed generation and pending/approved/rejected review labels. ASL verification is not persisted separately. Provider identifiers are remote-task metadata, not FK references to Supabase Storage. There is no database FK ensuring an object exists; missing-file handling and backups are therefore essential. Current upload/SQL updates and publication/item creation are not one distributed transaction; orphan objects/partial publication remain risks.

## 9. Prepared live persistence test — NO KLING

Status: PLANNED, NOT EXECUTED. No existing saved job exists. No specific approved MP4 has been supplied. Do not substitute the synthetic test-bars clip for approved media.

Minimum prerequisites: owner identifies the existing approved MP4 and authorizes its test upload; verify its playback, actual dimensions/duration/codec/byte size and record SHA-256 locally; use a uniquely labelled private test job; migration/permissions/backup checks pass. Do not publish the test asset. No paid generation is needed.

**Preferred case:** if an approved MP4 already belongs to a real MDCC job by test time, use that exact existing job and object; no import is needed. Record job ID, output_file and file hash privately, then run the eight checks below.

**Current empty-database case:** there is no general MP4 import endpoint. Do not silently relabel an existing MP4 as a Kling generation or fabricate a provider task ID. The existing worker completion path can be exercised as an explicitly labelled manual-import test, but needs approval for both its job/reference records and media upload:

1. Stop all local H3 workers and confirm no other queued jobs. Obtain permission for a still/reference image from the approved MP4, or an existing approved image. Current job validation requires 1–4 images; do not change that constraint or invent a reference merely to pass the test.
2. Sign in normally and bootstrap the CSRF token. Through the existing `POST /api?action=job`, prepare a job titled `PERSISTENCE TEST — existing approved MP4`, with a prompt explaining import-only/no generation, the real approved reference image, aspect, and supported requested duration. This creates a queued local_h3 test record; it does not itself call Kling. Record returned id. Its provider field describes the test route, not the original MP4's provenance.
3. With all real workers still stopped, the authorized test harness uses `POST /api?action=next` with the existing worker token and a clearly named manual-test worker. Assert the returned id equals the test id. If not, stop and restore the accidentally claimed job with explicit operator review; do not upload to it or continue claiming jobs. Prefer an isolated approved test environment if this cannot be controlled.
4. Create a local test-workflow manifest that truthfully records import-only, source MP4 SHA-256, job ID and approval reference. Use the SHA-256 of this manifest as workflow_sha256; do NOT label an MP4 hash as a ComfyUI workflow hash. The manifest and title identify this as an import test, not a generated result. Do not put credentials in the manifest.
5. Send the approved MP4 to `POST /api?action=complete` with multipart id, video and workflow_sha256, using the worker bearer token kept in-process. This uploads to private storage and changes that exact running job to review. Never call `/api?action=kling-create` or provider endpoints. A purpose-built import endpoint would avoid these worker-route constraints but is outside this migration-readiness change.
6. Verify SQL `SELECT id,engine,status,output_file,workflow_sha256,created_at,updated_at FROM public.mdcc_generation_jobs WHERE id=<recorded_test_id>;` after substituting the recorded integer ID. Expect review, a private videos/ path and matching test-manifest hash. Confirm it through the authorized library response. Record requested duration separately from actual MP4 duration because the current schema has no actual-output-duration field.

These are preparation instructions, not authorization to run the writes above. Use a reviewed local harness or authorized operator after approval; never paste worker tokens into browser URLs, screenshots or source control.

| Test | Exact acceptance evidence |
|---|---|
| 01 Library | Same recorded ID/title appears; pending review |
| 02 Playback | Decode succeeds, time advances, seeking works; bytes match source hash |
| 03 Refresh | Reload page, same ID remains and plays |
| 04 Sign-out/in | Private request denied after logout; same ID plays after fresh login |
| 05 Restart | Stop and restart the Documents Node app; same SQL row/object and playback remain |
| 06 Metadata | SQL id/output_file/hash agrees with job, library IDs and downloaded bytes |
| 07 Unauthorized | Separate clean browser/session gets no private video; Storage public route does not serve it |
| 08 Error | Verify a missing/corrupt *separate disposable test object*, only with explicit test-data modification approval; never remove/corrupt the approved source or its only stored copy |

Record PASS/FAIL/NOT TESTED with date, job ID and sanitized evidence. Missing/corrupt behavior already passed in isolated storage; mark live test 08 NOT TESTED unless a disposable fault fixture is authorized. Retain the private test asset until owner decides whether to keep it. Cleanup is separately authorized and targets only recorded test objects/records; never broad DELETE/TRUNCATE or bucket deletion.

## 10. Tests, exact next action and remaining risks

No application or migration code changed in this readiness pass, so no code-triggered test rerun is required. The preceding checkpoint has 44 passing automated tests, build PASS and eight isolated browser checks; those remain historical test results, not new live persistence proof.

**Exact next action:** owner/authorized SQL administrator runs section 3's READ-ONLY preflight in the correct Supabase project and reviews the index/RLS/grant/history results plus backup readiness. Only then approve section 5's migration execution. Stop before all production changes in this pass.

Remaining risks: unavailable catalog evidence; name collisions not visible through REST; actual backup/restore status unknown; write/signing/size-limit permissions not exercised; service-role credential exceeds functional minimum; no approved MP4 selected; no live persistence proof; nontransactional publication; interrupted submissions/collection can require operator recovery. No permission broadening, MySQL switch or new schema is justified by this migration.


## Latest preflight follow-up — workspace and access verification

Checked November 20, 2026, 21:09 UTC. **PARTIAL: catalog/security preflight remains BLOCKED by missing SQL administration access.** The statements in section 3 and the standalone preflight SQL have NOT been executed by Codex. Only read-only HTTPS API/schema/bucket requests were issued. No production SQL of any kind, writes, Kling calls or credits were used.

### Workspace comparison

- Both Git checkouts have commit `ad28958` on `codex/mdcc-video-library`.
- `C:\Users\dvmag\Downloads\Project\mdcc` has the older committed application and no Blog 009 uncommitted source changes. It is not the canonical current working tree.
- `C:\Users\dvmag\Documents\GitHub\MDCC_Digital_Commons-092626` contains the latest Blog 009 source edits, regression tests, browser fixture, evidence and documentation. Those uncommitted files were preserved.
- `Downloads\Project\blog009-migration-readiness.md` is an earlier staging copy. A content diff confirms the canonical document already contains its content plus the reviewed migration hash and executor-permission clarification. It was NOT copied over the newer document.
- Migration 003 content matches between checkouts after CRLF/LF normalization. Different raw file hashes here are line-ending differences, not different SQL. The canonical reviewed hash above remains unchanged.
- Only canonical documentation and new read-only evidence were updated in this follow-up. No source, environment or migration files were changed; nothing was committed, merged, deployed or uploaded.

### Refreshed results

| Check | Result and limit |
|---|---|
| MDCC tables | CONFIRMED through OpenAPI: jobs, items, CSV batches, characters |
| Jobs columns/types | CONFIRMED as exposed by PostgREST; complete server catalog/default/trigger definitions NOT VERIFIED |
| Required relationship | CONFIRMED as exposed: jobs.csv_batch_id references csv_batches.id; catalog FK validation state NOT VERIFIED |
| Both provider columns | MISSING; separate probes return PostgreSQL 42703 for each |
| Job records | No rows at time of read-only limit-1 query |
| Bucket configuration | CONFIRMED mdcc-media exists and public=false; bucket file_size_limit=null; effective project limits/write permission NOT VERIFIED |
| RLS flags and policies | NOT VERIFIED live; source files are not evidence of deployed flags/policies |
| Role grants and effective client access | NOT VERIFIED live; elevated app API access does not prove client isolation |
| Index/name conflicts | NOT VERIFIED; no catalog query channel available |
| Migration history | NOT VERIFIED; local numbered files do not establish ledger entries |
| Storage policies | NOT VERIFIED; private bucket flag alone is insufficient |
| Backup/restore | NOT VERIFIED |

New evidence: [schema comparison](evidence/blog009/preflight-schema-readonly.json), [API and bucket check](evidence/blog009/preflight-api-readiness.json).

### Why the remaining checks could not run

The inspected canonical .env/.env.local files have the app API key but no direct SQL connection configuration or management access token. No psql/Supabase CLI was found on PATH, no relevant database connector was available, and the connected browser inventory had no Supabase SQL Editor tab. This does not claim that the owner has no signed-in session in an unconnected browser. App REST credentials were not repurposed into administrator credentials. No RPC, exposed catalog schema, grants or credentials were created to bypass the limitation.

### Exact next action (still read-only)

Open the confirmed MDCC project in Supabase SQL Editor and run [blog009-preflight-readonly.sql](blog009-preflight-readonly.sql), or make that SQL Editor session available for the authorized read-only inspection. This extracted script includes section 3 plus storage RLS flags and effective role-privilege checks. It explicitly begins a read-only transaction and contains no DDL/DML. Share sanitized result tables, not secrets. If it reports a migration-history table, inspect that existing ledger as described in section 3; do not create one. Do not run section 5 or migration 003 yet.

Security checks passed in scope: environment files remain excluded from Git; no credential values printed; existing bucket is not public. This is NOT a complete RLS/access-control pass. Administrative results must establish RLS coverage, absence of unintended anon/authenticated access, applicable storage policies, expected index definition/name availability, required relationships and migration history before approval.

### Compatibility, backup and rollback verdict

**CONDITIONALLY COMPATIBLE, NOT APPROVED FOR APPLICATION.** The missing nullable provider columns fit the exposed current schema. Potential same-name index conflicts, unknown grants/policies and migration history remain unresolved. Required runtime versus migration-owner permissions are in section 4. Keep the original DDL unchanged pending actual catalog results.

Before any separately authorized migration: confirm a restorable SQL backup, export the current table/index/policy/grant definitions, retain a separate private-media backup/object inventory, and verify a restore path. Do not assume SQL backup includes MP4 bytes. An empty jobs table does not waive backups of other working data. Use transactional rollback before commit; after commit prefer application rollback while retaining additive columns, identifiers and media. Do not drop objects automatically or overwrite current uncommitted code. Exact procedures remain in sections 5–7, but are NOT authorized by this read-only request.

No application code changed in this follow-up, so the previous 44-test/build and isolated-persistence results are retained as prior results rather than claimed as new test runs.
