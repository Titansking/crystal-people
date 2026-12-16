-- Crystal People (Lite) — run once in Supabase → SQL Editor.

-- One row per employee per month.
create table if not exists public.reviews (
  id              uuid primary key default gen_random_uuid(),
  employee_id     text        not null,
  manager_id      text        not null,
  review_month    date        not null check (extract(day from review_month) = 1),
  output_quality  smallint    not null check (output_quality between 1 and 5),
  attendance      smallint    not null check (attendance between 1 and 5),
  teamwork        smallint    not null check (teamwork between 1 and 5),
  overall_score   numeric(3,2) generated always as ((output_quality + attendance + teamwork) / 3.0) stored,
  comment         text        not null check (char_length(comment) between 1 and 4000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint reviews_one_per_month unique (employee_id, review_month)
);

create index if not exists reviews_employee_month_idx
  on public.reviews (employee_id, review_month desc);

-- Cached AI growth summaries, invalidated when an employee's reviews change.
create table if not exists public.ai_summaries (
  employee_id   text primary key,
  source_hash   text        not null,
  summary       jsonb       not null,
  model         text,
  generated_at  timestamptz not null default now()
);

-- Lock both tables: RLS on with no policies means the public anon key can
-- read/write nothing. The app's server uses the service-role key and enforces
-- who-sees-what (manager: everyone; employee: only themselves).
alter table public.reviews      enable row level security;
alter table public.ai_summaries enable row level security;
