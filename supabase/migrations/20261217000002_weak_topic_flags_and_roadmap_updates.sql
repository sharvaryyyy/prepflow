-- Story 2.2: WeakTopicFlag queue, SELECT-only RLS, enqueue_weak_topic_recovery, and set_roadmap_item_mastery RPCs (E02-REQ-04, E02-REQ-05, E02-REQ-07, INV-1, AD-2, AD-8).

create table if not exists public.weak_topic_flags (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  topic_module_id text not null references public.topic_modules (id) on delete restrict,
  source_mock_attempt_id uuid null,
  flagged_at timestamptz not null default now(),
  resolved_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists weak_topic_flags_one_open_per_topic_uidx
  on public.weak_topic_flags (student_id, topic_module_id)
  where resolved_at is null;

create index if not exists weak_topic_flags_student_flagged_idx
  on public.weak_topic_flags (student_id, flagged_at desc);

create or replace function public.set_weak_topic_flags_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_weak_topic_flags_updated_at() from public, anon, authenticated;

drop trigger if exists weak_topic_flags_set_updated_at on public.weak_topic_flags;
create trigger weak_topic_flags_set_updated_at
  before update on public.weak_topic_flags
  for each row execute function public.set_weak_topic_flags_updated_at();

alter table public.weak_topic_flags enable row level security;

revoke all on public.weak_topic_flags from public, anon, authenticated;
grant select on public.weak_topic_flags to authenticated;

drop policy if exists "weak_topic_flags_select_own" on public.weak_topic_flags;
create policy "weak_topic_flags_select_own"
  on public.weak_topic_flags
  for select
  to authenticated
  using (auth.uid() = student_id);

create or replace function public.enqueue_weak_topic_recovery(
  p_topic_module_id text,
  p_source_mock_attempt_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_topic_id text;
  v_goal public.target_goals;
  v_roadmap public.roadmaps;
  v_flag public.weak_topic_flags;
  v_item public.roadmap_items;
  v_curr_pos integer;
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

  v_topic_id := btrim(coalesce(p_topic_module_id, ''), E' \t\r\n');
  if v_topic_id = '' or not exists (
    select 1
    from public.topic_modules tm
    where tm.id = v_topic_id
      and tm.status = 'published'
      and tm.archived_at is null
  ) then
    raise exception 'Topic module not found' using errcode = '22023';
  end if;

  perform public.ensure_student();

  perform 1
  from public.students s
  where s.id = v_uid
  for update;

  perform public.expire_elapsed_target_goals();

  select * into v_goal
  from public.target_goals tg
  where tg.student_id = v_uid
    and tg.status = 'active'
  for update;

  if not found then
    raise exception 'Active roadmap not found' using errcode = '22023';
  end if;

  select * into v_roadmap
  from public.roadmaps r
  where r.student_id = v_uid
    and r.target_goal_id = v_goal.id
  for update;

  if not found then
    raise exception 'Active roadmap not found' using errcode = '22023';
  end if;

  select * into v_flag
  from public.weak_topic_flags wtf
  where wtf.student_id = v_uid
    and wtf.topic_module_id = v_topic_id
    and wtf.resolved_at is null
  for update;

  if found then
    select * into v_item
    from public.roadmap_items ri
    where ri.roadmap_id = v_roadmap.id
      and ri.topic_module_id = v_topic_id
    for update;

    if found then
      v_curr_pos := v_item.position;
      if v_curr_pos > 1 then
        update public.roadmap_items
        set position = position + 1,
            updated_at = now()
        where roadmap_id = v_roadmap.id
          and position < v_curr_pos;
      end if;

      update public.roadmap_items
      set position = 1,
          status = 'available',
          priority_source = 'mock_weak',
          updated_at = now()
      where id = v_item.id
      returning * into v_item;
    else
      update public.roadmap_items
      set position = position + 1,
          updated_at = now()
      where roadmap_id = v_roadmap.id;

      insert into public.roadmap_items (
        roadmap_id,
        student_id,
        topic_module_id,
        position,
        status,
        priority_source
      )
      values (
        v_roadmap.id,
        v_uid,
        v_topic_id,
        1,
        'available',
        'mock_weak'
      )
      returning * into v_item;
    end if;

    return jsonb_build_object(
      'flag', to_jsonb(v_flag),
      'roadmap_item', to_jsonb(v_item),
      'deduplicated', true
    );
  end if;

  insert into public.weak_topic_flags (
    student_id,
    topic_module_id,
    source_mock_attempt_id
  )
  values (
    v_uid,
    v_topic_id,
    p_source_mock_attempt_id
  )
  returning * into v_flag;

  select * into v_item
  from public.roadmap_items ri
  where ri.roadmap_id = v_roadmap.id
    and ri.topic_module_id = v_topic_id
  for update;

  if found then
    v_curr_pos := v_item.position;
    if v_curr_pos > 1 then
      update public.roadmap_items
      set position = position + 1,
          updated_at = now()
      where roadmap_id = v_roadmap.id
        and position < v_curr_pos;
    end if;

    update public.roadmap_items
    set position = 1,
        priority_source = 'mock_weak',
        status = 'available',
        updated_at = now()
    where id = v_item.id
    returning * into v_item;
  else
    update public.roadmap_items
    set position = position + 1,
        updated_at = now()
    where roadmap_id = v_roadmap.id;

    insert into public.roadmap_items (
      roadmap_id,
      student_id,
      topic_module_id,
      position,
      status,
      priority_source
    )
    values (
      v_roadmap.id,
      v_uid,
      v_topic_id,
      1,
      'available',
      'mock_weak'
    )
    returning * into v_item;
  end if;

  return jsonb_build_object(
    'flag', to_jsonb(v_flag),
    'roadmap_item', to_jsonb(v_item),
    'deduplicated', false
  );
end;
$$;

revoke all on function public.enqueue_weak_topic_recovery(text, uuid) from public, anon;
grant execute on function public.enqueue_weak_topic_recovery(text, uuid) to authenticated;

create or replace function public.set_roadmap_item_mastery(
  p_roadmap_item_id uuid,
  p_mastered boolean
)
returns public.roadmap_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_item public.roadmap_items;
  v_updated public.roadmap_items;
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

  if p_roadmap_item_id is null then
    raise exception 'Roadmap item not found' using errcode = '22023';
  end if;

  if p_mastered is null then
    raise exception 'Mastered flag is required' using errcode = '22023';
  end if;

  perform public.expire_elapsed_target_goals();

  select ri.* into v_item
  from public.roadmap_items ri
  join public.roadmaps r on r.id = ri.roadmap_id
  join public.target_goals tg on tg.id = r.target_goal_id
  where ri.id = p_roadmap_item_id
    and ri.student_id = v_uid
    and r.student_id = v_uid
    and tg.student_id = v_uid
    and tg.status = 'active'
  for update of ri;

  if not found then
    raise exception 'Roadmap item not found' using errcode = '22023';
  end if;

  if v_item.status = 'locked' then
    raise exception 'Locked roadmap item cannot be toggled' using errcode = '22023';
  end if;

  update public.roadmap_items
  set status = case when p_mastered then 'mastered' else 'available' end,
      updated_at = now()
  where id = v_item.id
  returning * into v_updated;

  if p_mastered then
    update public.weak_topic_flags
    set resolved_at = now(),
        updated_at = now()
    where student_id = v_uid
      and topic_module_id = v_item.topic_module_id
      and resolved_at is null;
  end if;

  return v_updated;
end;
$$;

revoke all on function public.set_roadmap_item_mastery(uuid, boolean) from public, anon;
grant execute on function public.set_roadmap_item_mastery(uuid, boolean) to authenticated;
