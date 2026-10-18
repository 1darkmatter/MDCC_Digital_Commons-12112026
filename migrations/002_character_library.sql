-- Apply after 001_csv_batches.sql for existing installations.
begin;
create table if not exists public.mdcc_characters (
  id uuid primary key,
  name text not null check (length(name) between 1 and 180),
  notes text not null default '' check (length(notes) <= 2000),
  filename text not null,
  path text not null unique,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  created_at timestamptz not null default now()
);
alter table public.mdcc_characters enable row level security;
-- No public policies. Images stay in the existing private mdcc-media bucket.
commit;
