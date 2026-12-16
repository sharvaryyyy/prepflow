-- Story 1.3: Canonical topic taxonomy, practice items, and isolated answer keys (AD-6, AD-8, AD-15).

create or replace function public.set_content_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_content_updated_at() from public, anon, authenticated;

create table if not exists public.topic_modules (
  id text primary key check (
    id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(id) between 1 and 120
  ),
  category text not null check (category in ('dsa', 'core_cs', 'aptitude')),
  title text not null check (char_length(btrim(title)) > 0),
  description text not null default '',
  sort_order integer not null check (sort_order >= 0),
  estimated_minutes integer not null default 30 check (estimated_minutes > 0),
  status text not null default 'published' check (status in ('published', 'archived')),
  archived_at timestamptz,
  source text not null check (char_length(btrim(source)) > 0),
  license text not null check (char_length(btrim(license)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topic_modules_status_archived_at_check check (
    (status = 'published' and archived_at is null)
    or (status = 'archived' and archived_at is not null)
  )
);

create index if not exists topic_modules_published_order_idx
  on public.topic_modules (sort_order asc, id asc)
  where status = 'published' and archived_at is null;

drop trigger if exists topic_modules_set_updated_at on public.topic_modules;
create trigger topic_modules_set_updated_at
  before update on public.topic_modules
  for each row execute function public.set_content_updated_at();

alter table public.topic_modules enable row level security;

revoke all on public.topic_modules from public, anon, authenticated;
grant select on public.topic_modules to authenticated;

drop policy if exists "topic_modules_select_published" on public.topic_modules;
create policy "topic_modules_select_published"
  on public.topic_modules
  for select
  to authenticated
  using (status = 'published' and archived_at is null);

create table if not exists public.practice_items (
  id text primary key check (
    id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(id) between 1 and 120
  ),
  topic_module_id text not null references public.topic_modules (id) on delete restrict,
  title text not null check (char_length(btrim(title)) > 0),
  prompt text not null check (char_length(btrim(prompt)) > 0),
  format text not null check (format in ('mcq', 'concept', 'coding')),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  is_diagnostic boolean not null default false,
  diagnostic_order integer check (diagnostic_order is null or diagnostic_order >= 1),
  estimated_seconds integer not null check (estimated_seconds > 0 and estimated_seconds <= 3600),
  options jsonb,
  status text not null default 'published' check (status in ('published', 'archived')),
  archived_at timestamptz,
  source text not null check (char_length(btrim(source)) > 0),
  license text not null check (char_length(btrim(license)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint practice_items_status_archived_at_check check (
    (status = 'published' and archived_at is null)
    or (status = 'archived' and archived_at is not null)
  ),
  constraint practice_items_mcq_options_check check (
    format <> 'mcq'
    or (
      options is not null
      and jsonb_typeof(options) = 'array'
      and jsonb_array_length(options) >= 2
    )
  ),
  constraint practice_items_non_mcq_options_check check (
    format = 'mcq' or options is null or jsonb_typeof(options) = 'array'
  ),
  constraint practice_items_diagnostic_mcq_check check (
    not is_diagnostic or (format = 'mcq' and diagnostic_order is not null)
  )
);

create index if not exists practice_items_topic_module_id_idx
  on public.practice_items (topic_module_id);

create index if not exists practice_items_diagnostic_order_idx
  on public.practice_items (diagnostic_order asc, id asc)
  where is_diagnostic = true and status = 'published' and archived_at is null;

create unique index if not exists practice_items_diagnostic_order_uidx
  on public.practice_items (diagnostic_order)
  where is_diagnostic = true and status = 'published' and archived_at is null;

drop trigger if exists practice_items_set_updated_at on public.practice_items;
create trigger practice_items_set_updated_at
  before update on public.practice_items
  for each row execute function public.set_content_updated_at();

alter table public.practice_items enable row level security;

revoke all on public.practice_items from public, anon, authenticated;
grant select on public.practice_items to authenticated;

drop policy if exists "practice_items_select_published" on public.practice_items;
create policy "practice_items_select_published"
  on public.practice_items
  for select
  to authenticated
  using (
    status = 'published'
    and archived_at is null
    and exists (
      select 1
      from public.topic_modules tm
      where tm.id = topic_module_id
        and tm.status = 'published'
        and tm.archived_at is null
    )
  );

create table if not exists public.practice_item_answer_keys (
  id text primary key check (
    id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(id) between 1 and 120
  ),
  practice_item_id text not null unique references public.practice_items (id) on delete cascade,
  correct_option_id text check (
    correct_option_id is null or char_length(btrim(correct_option_id)) > 0
  ),
  reference_solution text check (
    reference_solution is null or char_length(btrim(reference_solution)) > 0
  ),
  explanation text not null check (char_length(btrim(explanation)) > 0),
  source text not null check (char_length(btrim(source)) > 0),
  license text not null check (char_length(btrim(license)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint practice_item_answer_keys_payload_check check (
    correct_option_id is not null or reference_solution is not null
  )
);

drop trigger if exists practice_item_answer_keys_set_updated_at on public.practice_item_answer_keys;
create trigger practice_item_answer_keys_set_updated_at
  before update on public.practice_item_answer_keys
  for each row execute function public.set_content_updated_at();

alter table public.practice_item_answer_keys enable row level security;

-- Answer keys and reference solutions have zero anon/authenticated access (AD-8).
revoke all on public.practice_item_answer_keys from public, anon, authenticated;
