-- Apply after 001 and 002. No existing jobs or media are removed.
begin;
alter table public.mdcc_generation_jobs add column if not exists provider_external_id text;
alter table public.mdcc_generation_jobs add column if not exists provider_task_id text;
create unique index if not exists mdcc_provider_external_id_idx on public.mdcc_generation_jobs(provider_external_id) where provider_external_id is not null;
commit;
notify pgrst, 'reload schema';
