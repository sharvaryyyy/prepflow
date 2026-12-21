-- Story 2.1: Personalized roadmaps, roadmap items, SELECT-only RLS, and commit_student_roadmap RPC (AD-2, AD-6, AD-8, AD-14, AD-15).

create table if not exists public.roadmaps (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  target_goal_id uuid not null unique references public.target_goals (id) on delete cascade,
  generation_mode text not null check (generation_mode in ('diagnostic', 'self_rating', 'default')),
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists roadmaps_student_generated_at_idx
  on public.roadmaps (student_id, generated_at desc);

create or replace function public.set_roadmaps_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_roadmaps_updated_at() from public, anon, authenticated;

drop trigger if exists roadmaps_set_updated_at on public.roadmaps;
create trigger roadmaps_set_updated_at
  before update on public.roadmaps
  for each row execute function public.set_roadmaps_updated_at();

alter table public.roadmaps enable row level security;

revoke all on public.roadmaps from public, anon, authenticated;
grant select on public.roadmaps to authenticated;

drop policy if exists "roadmaps_select_own" on public.roadmaps;
create policy "roadmaps_select_own"
  on public.roadmaps
  for select
  to authenticated
  using (auth.uid() = student_id);

create table if not exists public.roadmap_items (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.roadmaps (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  topic_module_id text not null references public.topic_modules (id) on delete restrict,
  position integer not null check (position >= 1),
  status text not null default 'available' check (status in ('locked', 'available', 'mastered')),
  priority_source text not null check (priority_source in ('diagnostic', 'self_rating', 'mock_weak', 'default')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint roadmap_items_roadmap_topic_uidx unique (roadmap_id, topic_module_id),
  constraint roadmap_items_roadmap_position_uidx unique (roadmap_id, position) deferrable initially deferred
);

create index if not exists roadmap_items_roadmap_position_idx
  on public.roadmap_items (roadmap_id, position asc);

create index if not exists roadmap_items_student_roadmap_idx
  on public.roadmap_items (student_id, roadmap_id);

create or replace function public.set_roadmap_items_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_roadmap_items_updated_at() from public, anon, authenticated;

drop trigger if exists roadmap_items_set_updated_at on public.roadmap_items;
create trigger roadmap_items_set_updated_at
  before update on public.roadmap_items
  for each row execute function public.set_roadmap_items_updated_at();

alter table public.roadmap_items enable row level security;

revoke all on public.roadmap_items from public, anon, authenticated;
grant select on public.roadmap_items to authenticated;

drop policy if exists "roadmap_items_select_own" on public.roadmap_items;
create policy "roadmap_items_select_own"
  on public.roadmap_items
  for select
  to authenticated
  using (auth.uid() = student_id);

create or replace function public.commit_student_roadmap(
  p_target_goal_id uuid,
  p_generation_mode text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_goal public.target_goals;
  v_published_count integer;
  v_elem jsonb;
  v_pos_text text;
  v_pos integer;
  v_topic_id text;
  v_priority_source text;
  v_item_count integer;
  v_distinct_topics integer;
  v_distinct_positions integer;
  v_matched_published integer;
  v_mastered_topics text[];
  v_open_weak_topics text[];
  v_roadmap public.roadmaps;
  v_items_json jsonb;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
  ) then
    raise exception 'Email confirmation required' using errcode = '42501';
  end if;

  if p_target_goal_id is null then
    raise exception 'Target goal ID is required' using errcode = '22023';
  end if;

  if p_generation_mode is null or p_generation_mode not in ('diagnostic', 'self_rating', 'default') then
    raise exception 'Invalid generation mode' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Roadmap items array is required' using errcode = '22023';
  end if;

  perform public.ensure_student();

  perform 1
  from public.students s
  where s.id = v_uid
  for update;

  perform public.expire_elapsed_target_goals();

  select * into v_goal
  from public.target_goals tg
  where tg.id = p_target_goal_id
    and tg.student_id = v_uid
    and tg.status = 'active'
  for update;

  if not found then
    raise exception 'Active target goal not found for student' using errcode = '22023';
  end if;

  select count(*)::integer into v_published_count
  from public.topic_modules tm
  where tm.status = 'published'
    and tm.archived_at is null;

  if v_published_count is null or v_published_count <= 0 then
    raise exception 'No published canonical topic modules found' using errcode = '22023';
  end if;

  if jsonb_array_length(p_items) <> v_published_count then
    raise exception 'Roadmap items must cover all % published canonical topics', v_published_count
      using errcode = '22023';
  end if;

  for v_elem in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_elem) <> 'object' then
      raise exception 'Each roadmap item must be a JSON object' using errcode = '22023';
    end if;

    v_topic_id := btrim(coalesce(v_elem->>'topic_module_id', ''), E' \t\r\n');
    if v_topic_id = '' then
      raise exception 'topic_module_id is required on every roadmap item' using errcode = '22023';
    end if;

    if jsonb_typeof(v_elem->'position') <> 'number' then
      raise exception 'position must be an integer on every roadmap item' using errcode = '22023';
    end if;

    v_pos_text := btrim(coalesce(v_elem->>'position', ''), E' \t\r\n');
    if v_pos_text !~ '^[0-9]+$' or char_length(v_pos_text) > 9 then
      raise exception 'position must be a positive integer' using errcode = '22023';
    end if;

    v_pos := v_pos_text::integer;
    if v_pos < 1 or v_pos > v_published_count then
      raise exception 'position must be between 1 and %', v_published_count using errcode = '22023';
    end if;

    v_priority_source := v_elem->>'priority_source';
    if v_priority_source is null or (
      (p_generation_mode = 'default' and v_priority_source <> 'default')
      or (p_generation_mode = 'self_rating' and v_priority_source not in ('self_rating', 'default'))
      or (p_generation_mode = 'diagnostic' and v_priority_source not in ('diagnostic', 'default'))
    ) then
      raise exception 'Invalid priority_source on roadmap item' using errcode = '22023';
    end if;
  end loop;

  select
    count(*)::integer,
    count(distinct elem->>'topic_module_id')::integer,
    count(distinct (elem->>'position')::integer)::integer,
    count(*) filter (
      where exists (
        select 1
        from public.topic_modules tm
        where tm.id = elem->>'topic_module_id'
          and tm.status = 'published'
          and tm.archived_at is null
      )
    )::integer
  into
    v_item_count,
    v_distinct_topics,
    v_distinct_positions,
    v_matched_published
  from jsonb_array_elements(p_items) as elem;

  if v_item_count <> v_published_count
     or v_distinct_topics <> v_published_count
     or v_distinct_positions <> v_published_count
     or v_matched_published <> v_published_count then
    raise exception 'Roadmap items must cover all published canonical topics with unique contiguous positions 1..%', v_published_count
      using errcode = '22023';
  end if;

  -- Preserve mastered topics from the student's current or prior roadmaps.
  select coalesce(array_agg(distinct ri.topic_module_id), array[]::text[])
  into v_mastered_topics
  from public.roadmap_items ri
  where ri.student_id = v_uid
    and ri.status = 'mastered';

  -- Preserve open weak_topic_flags (newest flagged first) at positions 1..k.
  v_open_weak_topics := array[]::text[];
  if to_regclass('public.weak_topic_flags') is not null then
    execute $q$
      select coalesce(
        array_agg(wtf.topic_module_id order by wtf.flagged_at desc, wtf.id asc),
        array[]::text[]
      )
      from public.weak_topic_flags wtf
      where wtf.student_id = $1
        and wtf.resolved_at is null
        and exists (
          select 1
          from jsonb_array_elements($2) as elem
          where (elem->>'topic_module_id') = wtf.topic_module_id
        )
    $q$
    into v_open_weak_topics
    using v_uid, p_items;
    v_open_weak_topics := coalesce(v_open_weak_topics, array[]::text[]);
  end if;

  insert into public.roadmaps (
    student_id,
    target_goal_id,
    generation_mode,
    generated_at
  )
  values (
    v_uid,
    p_target_goal_id,
    p_generation_mode,
    now()
  )
  on conflict (target_goal_id) do update
    set generation_mode = excluded.generation_mode,
        generated_at = now(),
        updated_at = now()
  returning * into v_roadmap;

  delete from public.roadmap_items ri
  where ri.roadmap_id = v_roadmap.id
    and not exists (
      select 1
      from jsonb_array_elements(p_items) as elem
      where (elem->>'topic_module_id') = ri.topic_module_id
    );

  with open_weak as (
    select
      t.topic_id as topic_module_id,
      t.ord::integer as position,
      'available'::text as status,
      'mock_weak'::text as priority_source
    from unnest(v_open_weak_topics) with ordinality as t(topic_id, ord)
  ),
  remaining as (
    select
      elem->>'topic_module_id' as topic_module_id,
      (
        coalesce(cardinality(v_open_weak_topics), 0)
        + row_number() over (order by (elem->>'position')::integer asc)
      )::integer as position,
      case
        when (elem->>'topic_module_id') = any(v_mastered_topics) then 'mastered'
        else 'available'
      end as status,
      elem->>'priority_source' as priority_source
    from jsonb_array_elements(p_items) as elem
    where not ((elem->>'topic_module_id') = any(v_open_weak_topics))
  ),
  combined as (
    select * from open_weak
    union all
    select * from remaining
  )
  insert into public.roadmap_items (
    roadmap_id,
    student_id,
    topic_module_id,
    position,
    status,
    priority_source
  )
  select
    v_roadmap.id,
    v_uid,
    c.topic_module_id,
    c.position,
    c.status,
    c.priority_source
  from combined c
  on conflict (roadmap_id, topic_module_id) do update
    set position = excluded.position,
        status = case
          when excluded.priority_source = 'mock_weak' then 'available'
          when public.roadmap_items.status = 'mastered' then 'mastered'
          else 'available'
        end,
        priority_source = excluded.priority_source,
        updated_at = now();

  select coalesce(
    jsonb_agg(to_jsonb(ri) order by ri.position asc),
    '[]'::jsonb
  )
  into v_items_json
  from public.roadmap_items ri
  where ri.roadmap_id = v_roadmap.id;

  return jsonb_build_object(
    'roadmap', to_jsonb(v_roadmap),
    'items', v_items_json
  );
end;
$$;

revoke all on function public.commit_student_roadmap(uuid, text, jsonb) from public, anon;
grant execute on function public.commit_student_roadmap(uuid, text, jsonb) to authenticated;
