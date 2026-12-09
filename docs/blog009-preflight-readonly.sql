-- Prepared only. Run against the confirmed MDCC project as an authorized administrator.
-- READ ONLY. Does not execute migration 003. Do not paste the migration itself.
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

-- Storage RLS flags and effective table privileges, not just visible grants.
select n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='storage' and c.relname in ('objects','buckets');

select r.rolname,n.nspname,c.relname,
       has_table_privilege(r.oid,c.oid,'SELECT') as can_select,
       has_table_privilege(r.oid,c.oid,'INSERT') as can_insert,
       has_table_privilege(r.oid,c.oid,'UPDATE') as can_update,
       has_table_privilege(r.oid,c.oid,'DELETE') as can_delete,
       r.rolbypassrls,r.rolsuper
from pg_roles r cross join pg_class c
join pg_namespace n on n.oid=c.relnamespace
where r.rolname in ('anon','authenticated','service_role')
and ((n.nspname='public' and c.relname in
 ('mdcc_items','mdcc_generation_jobs','mdcc_csv_batches','mdcc_characters'))
 or (n.nspname='storage' and c.relname='objects'))
order by r.rolname,n.nspname,c.relname;

commit;
