-- Story 1.2 (Part 1): Student timezone capture (AD-13) and TargetGoal schema, RLS, and RPCs (AD-2, AD-8).

alter table public.students
  add column if not exists timezone text not null default 'Asia/Kolkata',
  add column if not exists timezone_captured_at timestamptz;

alter table public.students
  drop constraint if exists students_timezone_non_empty_check;

alter table public.students
  add constraint students_timezone_non_empty_check
  check (char_length(btrim(timezone)) > 0 and char_length(timezone) <= 100);

create table if not exists public.target_goals (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  role_track text not null default 'swe_tech' check (role_track in ('swe_tech')),
  target_tier text not null check (target_tier in ('faang_big_tech', 'product_startups', 'service_campus')),
  target_companies text not null default '' check (char_length(target_companies) <= 200),
  target_date date not null,
  status text not null default 'active' check (status in ('active', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists target_goals_one_active_per_student_uidx
  on public.target_goals (student_id)
  where status = 'active';

create index if not exists target_goals_student_created_at_idx
  on public.target_goals (student_id, created_at desc);

create or replace function public.set_target_goals_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_target_goals_updated_at() from public, anon, authenticated;

drop trigger if exists target_goals_set_updated_at on public.target_goals;
create trigger target_goals_set_updated_at
  before update on public.target_goals
  for each row execute function public.set_target_goals_updated_at();

alter table public.target_goals enable row level security;

-- Own-row SELECT only; all writes happen via SECURITY DEFINER RPCs.
revoke all on public.target_goals from public, anon, authenticated;
grant select on public.target_goals to authenticated;

drop policy if exists "target_goals_select_own" on public.target_goals;
create policy "target_goals_select_own"
  on public.target_goals
  for select
  to authenticated
  using (auth.uid() = student_id);

create or replace function public.resolve_valid_timezone(candidate text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_trimmed text;
begin
  v_trimmed := btrim(coalesce(candidate, ''), E' \t\r\n');
  if v_trimmed = '' or char_length(v_trimmed) > 100 then
    return 'Asia/Kolkata';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_timezone_names tz
    where tz.name = v_trimmed
      and (tz.name like '%/%' or tz.name = 'UTC')
  ) then
    return v_trimmed;
  end if;

  return 'Asia/Kolkata';
end;
$$;

revoke all on function public.resolve_valid_timezone(text) from public, anon, authenticated;

create or replace function public.expire_elapsed_target_goals()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_student_tz text;
  v_effective_tz text;
  v_today date;
  v_updated_count integer := 0;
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

  select s.timezone into v_student_tz
  from public.students s
  where s.id = v_uid;

  if not found then
    return 0;
  end if;

  v_effective_tz := public.resolve_valid_timezone(v_student_tz);
  v_today := (now() at time zone v_effective_tz)::date;

  update public.target_goals
  set status = 'expired'
  where student_id = v_uid
    and status = 'active'
    and target_date <= v_today;

  get diagnostics v_updated_count = row_count;
  return v_updated_count;
end;
$$;

revoke all on function public.expire_elapsed_target_goals() from public, anon;
grant execute on function public.expire_elapsed_target_goals() to authenticated;

create or replace function public.get_active_target_goal()
returns setof public.target_goals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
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

  perform public.expire_elapsed_target_goals();

  return query
  select tg.*
  from public.target_goals tg
  where tg.student_id = v_uid
    and tg.status = 'active'
  limit 1;
end;
$$;

revoke all on function public.get_active_target_goal() from public, anon;
grant execute on function public.get_active_target_goal() to authenticated;

create or replace function public.save_target_goal(
  p_role_track text,
  p_target_tier text,
  p_target_companies text,
  p_target_date date,
  p_timezone text default null
)
returns public.target_goals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_student public.students;
  v_effective_tz text;
  v_today date;
  v_companies text;
  v_goal public.target_goals;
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

  if p_role_track is null or p_role_track <> 'swe_tech' then
    raise exception 'Only swe_tech role track is supported' using errcode = '22023';
  end if;

  if p_target_tier is null or p_target_tier not in ('faang_big_tech', 'product_startups', 'service_campus') then
    raise exception 'Invalid target tier' using errcode = '22023';
  end if;

  v_companies := btrim(coalesce(p_target_companies, ''), E' \t\r\n');
  if char_length(v_companies) > 200 then
    raise exception 'Target companies must be 200 characters or fewer' using errcode = '22023';
  end if;

  if p_target_date is null then
    raise exception 'Target date is required' using errcode = '22023';
  end if;

  perform public.ensure_student();

  select * into v_student
  from public.students
  where id = v_uid
  for update;

  if v_student.timezone_captured_at is null then
    v_effective_tz := public.resolve_valid_timezone(p_timezone);
  else
    v_effective_tz := public.resolve_valid_timezone(v_student.timezone);
  end if;

  v_today := (now() at time zone v_effective_tz)::date;
  if p_target_date <= v_today then
    raise exception 'Target date must be in the future' using errcode = '22023';
  end if;

  if v_student.timezone_captured_at is null then
    update public.students
    set timezone = v_effective_tz,
        timezone_captured_at = now()
    where id = v_uid
      and timezone_captured_at is null;
  end if;

  update public.target_goals
  set status = 'expired'
  where student_id = v_uid
    and status = 'active';

  insert into public.target_goals (
    student_id,
    role_track,
    target_tier,
    target_companies,
    target_date,
    status
  )
  values (
    v_uid,
    p_role_track,
    p_target_tier,
    v_companies,
    p_target_date,
    'active'
  )
  returning * into v_goal;

  return v_goal;
end;
$$;

revoke all on function public.save_target_goal(text, text, text, date, text) from public, anon;
grant execute on function public.save_target_goal(text, text, text, date, text) to authenticated;
