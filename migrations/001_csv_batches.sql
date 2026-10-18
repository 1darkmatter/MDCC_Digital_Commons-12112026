-- Apply once to an existing MDCC database before deploying the CSV admin update.
-- Re-running is safe. Sources and drafts remain private under RLS.
begin;
create table if not exists public.mdcc_csv_batches (
  id uuid primary key,
  filename text not null,
  source text not null,
  original_source text not null,
  source_sha256 text not null unique,
  rows jsonb not null check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) between 1 and 200),
  job_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(job_ids) = 'array'),
  submitting boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.mdcc_csv_batches enable row level security;
alter table public.mdcc_generation_jobs add column if not exists engine text not null default 'local_h3' check (engine in ('local_h3','kling_motion'));
alter table public.mdcc_generation_jobs add column if not exists scene_id text;
alter table public.mdcc_generation_jobs add column if not exists character text not null default '';
alter table public.mdcc_generation_jobs add column if not exists motion_reference text not null default '';
alter table public.mdcc_generation_jobs add column if not exists character_reference text not null default '';
alter table public.mdcc_generation_jobs add column if not exists notes text not null default '';
alter table public.mdcc_generation_jobs add column if not exists csv_batch_id uuid references public.mdcc_csv_batches(id);
create unique index if not exists mdcc_csv_scene_once_idx on public.mdcc_generation_jobs(csv_batch_id,scene_id) where csv_batch_id is not null;
-- No anonymous/authenticated client grants or RLS policies are added.
commit;
