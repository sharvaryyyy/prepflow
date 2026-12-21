-- Story 1.2 (Part 2): Practice attempts, diagnostic skip skill profiles, ReadinessScore/ReadinessSnapshot,
-- diagnostic onboarding RPCs, and once-per-student diagnostic telemetry constraints (AD-2, AD-3, AD-8, AD-9, AD-11, AD-13, AD-14).

create table if not exists public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  practice_item_id text not null references public.practice_items (id) on delete restrict,
  topic_module_id text not null references public.topic_modules (id) on delete restrict,
  source text not null check (source in ('diagnostic', 'practice', 'mock')),
  format text not null check (format in ('mcq', 'concept', 'coding')),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  selected_option_id text check (
    selected_option_id is null or char_length(btrim(selected_option_id, E' \t\r\n')) > 0
  ),
  is_correct boolean,
  is_scored boolean not null default true,
  is_self_reported boolean not null default false,
  timezone text not null check (
    char_length(btrim(timezone, E' \t\r\n')) > 0 and char_length(timezone) <= 100
  ),
  idempotency_key text not null check (
    char_length(btrim(idempotency_key, E' \t\r\n')) > 0 and char_length(idempotency_key) <= 200
  ),
  batch_idempotency_key text check (
    batch_idempotency_key is null
    or (
      char_length(btrim(batch_idempotency_key, E' \t\r\n')) > 0
      and char_length(batch_idempotency_key) <= 200
    )
  ),
  attempted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint practice_attempts_student_idempotency_uidx unique (student_id, idempotency_key),
  constraint practice_attempts_scored_correctness_check check (
    not is_scored or is_correct is not null
  )
);

create unique index if not exists practice_attempts_one_diagnostic_per_item_uidx
  on public.practice_attempts (student_id, practice_item_id)
  where source = 'diagnostic';

create index if not exists practice_attempts_student_attempted_at_idx
  on public.practice_attempts (student_id, attempted_at desc);

create index if not exists practice_attempts_student_source_idx
  on public.practice_attempts (student_id, source, attempted_at desc);

create index if not exists practice_attempts_student_batch_key_idx
  on public.practice_attempts (student_id, batch_idempotency_key)
  where batch_idempotency_key is not null;

alter table public.practice_attempts enable row level security;

-- Own-row SELECT only; writes happen strictly server-side via admin scoring or SECURITY DEFINER RPCs (AD-8).
revoke all on public.practice_attempts from public, anon, authenticated;
grant select on public.practice_attempts to authenticated;

drop policy if exists "practice_attempts_select_own" on public.practice_attempts;
create policy "practice_attempts_select_own"
  on public.practice_attempts
  for select
  to authenticated
  using (auth.uid() = student_id);

create table if not exists public.skill_profile_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  category text not null check (category in ('dsa', 'core_cs', 'aptitude')),
  level text not null check (level in ('beginner', 'intermediate', 'confident')),
  source text not null default 'diagnostic_skip' check (source in ('diagnostic_skip')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint skill_profile_entries_student_category_uidx unique (student_id, category)
);

create or replace function public.set_skill_profile_entries_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_skill_profile_entries_updated_at() from public, anon, authenticated;

drop trigger if exists skill_profile_entries_set_updated_at on public.skill_profile_entries;
create trigger skill_profile_entries_set_updated_at
  before update on public.skill_profile_entries
  for each row execute function public.set_skill_profile_entries_updated_at();

alter table public.skill_profile_entries enable row level security;

revoke all on public.skill_profile_entries from public, anon, authenticated;
grant select on public.skill_profile_entries to authenticated;

drop policy if exists "skill_profile_entries_select_own" on public.skill_profile_entries;
create policy "skill_profile_entries_select_own"
  on public.skill_profile_entries
  for select
  to authenticated
  using (auth.uid() = student_id);

create table if not exists public.readiness_scores (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students (id) on delete cascade,
  score numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  state text not null check (state in ('uncalibrated', 'current', 'stale')),
  scored_attempts_count integer not null default 0 check (scored_attempts_count >= 0),
  topic_modules_count integer not null default 19 check (topic_modules_count > 0),
  topic_breakdown jsonb not null default '{}'::jsonb check (jsonb_typeof(topic_breakdown) = 'object'),
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint readiness_scores_state_score_check check (
    (state = 'uncalibrated' and score is null)
    or (state in ('current', 'stale') and score is not null)
  )
);

create or replace function public.set_readiness_scores_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_readiness_scores_updated_at() from public, anon, authenticated;

drop trigger if exists readiness_scores_set_updated_at on public.readiness_scores;
create trigger readiness_scores_set_updated_at
  before update on public.readiness_scores
  for each row execute function public.set_readiness_scores_updated_at();

alter table public.readiness_scores enable row level security;

revoke all on public.readiness_scores from public, anon, authenticated;
grant select on public.readiness_scores to authenticated;

drop policy if exists "readiness_scores_select_own" on public.readiness_scores;
create policy "readiness_scores_select_own"
  on public.readiness_scores
  for select
  to authenticated
  using (auth.uid() = student_id);

create table if not exists public.readiness_snapshots (
  id uuid primary key default gen_random_uuid(),
  readiness_score_id uuid not null references public.readiness_scores (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  score numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  state text not null check (state in ('uncalibrated', 'current', 'stale')),
  scored_attempts_count integer not null default 0 check (scored_attempts_count >= 0),
  topic_modules_count integer not null default 19 check (topic_modules_count > 0),
  source text not null check (
    source in ('diagnostic', 'diagnostic_skip', 'practice', 'mock', 'recompute')
  ),
  idempotency_key text check (
    idempotency_key is null
    or (
      char_length(btrim(idempotency_key, E' \t\r\n')) > 0
      and char_length(idempotency_key) <= 200
    )
  ),
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint readiness_snapshots_state_score_check check (
    (state = 'uncalibrated' and score is null)
    or (state in ('current', 'stale') and score is not null)
  )
);

create unique index if not exists readiness_snapshots_student_idempotency_uidx
  on public.readiness_snapshots (student_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists readiness_snapshots_student_recorded_at_idx
  on public.readiness_snapshots (student_id, recorded_at desc);

alter table public.readiness_snapshots enable row level security;

revoke all on public.readiness_snapshots from public, anon, authenticated;
grant select on public.readiness_snapshots to authenticated;

drop policy if exists "readiness_snapshots_select_own" on public.readiness_snapshots;
create policy "readiness_snapshots_select_own"
  on public.readiness_snapshots
  for select
  to authenticated
  using (auth.uid() = student_id);

-- Extend once-per-student telemetry index and log_event() RPC for diagnostic_* events (AD-11).
drop index if exists public.events_once_per_student_idx;
create unique index events_once_per_student_idx
  on public.events (student_id, name)
  where name in (
    'student_created',
    'onboarding_started',
    'diagnostic_started',
    'diagnostic_completed',
    'diagnostic_skipped'
  );

create or replace function public.log_event(
  event_name text,
  event_props jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_props jsonb;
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

  if event_name is null or event_name not in (
    'student_created',
    'onboarding_started',
    'diagnostic_started',
    'diagnostic_completed',
    'diagnostic_skipped',
    'practice_item_opened',
    'practice_attempt_completed',
    'mock_started',
    'mock_finalized',
    'weak_topic_flagged',
    'ai_question_asked'
  ) then
    raise exception 'Invalid telemetry event name: %', coalesce(event_name, '<null>')
      using errcode = '22023';
  end if;

  v_props := coalesce(event_props, '{}'::jsonb);

  if jsonb_typeof(v_props) <> 'object' then
    raise exception 'Telemetry props must be a JSON object'
      using errcode = '22023';
  end if;

  if public.jsonb_has_pii_keys(v_props) then
    raise exception 'Telemetry props must not contain PII keys'
      using errcode = '22023';
  end if;

  perform public.ensure_student();

  if event_name in (
    'student_created',
    'onboarding_started',
    'diagnostic_started',
    'diagnostic_completed',
    'diagnostic_skipped'
  ) then
    insert into public.events (student_id, name, props)
    values (v_uid, event_name, v_props)
    on conflict (student_id, name)
      where name in (
        'student_created',
        'onboarding_started',
        'diagnostic_started',
        'diagnostic_completed',
        'diagnostic_skipped'
      )
      do nothing;
  else
    insert into public.events (student_id, name, props)
    values (v_uid, event_name, v_props);
  end if;
end;
$$;

revoke all on function public.log_event(text, jsonb) from public, anon;
grant execute on function public.log_event(text, jsonb) to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
begin
  v_display_name := public.extract_student_display_name(new.raw_user_meta_data);

  insert into public.students (id, display_name)
  values (new.id, v_display_name)
  on conflict (id) do nothing;

  insert into public.events (student_id, name, props)
  values (new.id, 'student_created', '{}'::jsonb)
  on conflict (student_id, name)
    where name in (
      'student_created',
      'onboarding_started',
      'diagnostic_started',
      'diagnostic_completed',
      'diagnostic_skipped'
    )
    do nothing;

  return new;
end;
$$;

create or replace function public.ensure_student()
returns public.students
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_meta jsonb;
  v_display_name text;
  v_student public.students;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select * into v_student
  from public.students
  where id = v_uid;

  if not found then
    select u.raw_user_meta_data into v_meta
    from auth.users u
    where u.id = v_uid;

    if not found then
      raise exception 'Auth user not found' using errcode = '42501';
    end if;

    v_display_name := public.extract_student_display_name(v_meta);

    insert into public.students (id, display_name)
    values (v_uid, v_display_name)
    on conflict (id) do nothing;

    select * into v_student
    from public.students
    where id = v_uid;
  end if;

  insert into public.events (student_id, name, props)
  values (v_uid, 'student_created', '{}'::jsonb)
  on conflict (student_id, name)
    where name in (
      'student_created',
      'onboarding_started',
      'diagnostic_started',
      'diagnostic_completed',
      'diagnostic_skipped'
    )
    do nothing;

  return v_student;
end;
$$;

revoke all on function public.ensure_student() from public, anon;
grant execute on function public.ensure_student() to authenticated;

-- Atomically transitions student status from onboarding -> active after diagnostic attempts & readiness commit.
create or replace function public.complete_diagnostic_onboarding()
returns public.students
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_student public.students;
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

  if not exists (
    select 1
    from public.target_goals tg
    where tg.student_id = v_uid
      and tg.status = 'active'
  ) then
    raise exception 'Active target goal is required' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.practice_attempts pa
    where pa.student_id = v_uid
      and pa.source = 'diagnostic'
  ) then
    raise exception 'Diagnostic attempts must be committed before activation' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.readiness_scores rs
    where rs.student_id = v_uid
  ) then
    raise exception 'ReadinessScore must be committed before activation' using errcode = '22023';
  end if;

  update public.students
  set status = 'active'
  where id = v_uid
    and status = 'onboarding';

  select * into v_student
  from public.students
  where id = v_uid;

  return v_student;
end;
$$;

revoke all on function public.complete_diagnostic_onboarding() from public, anon;
grant execute on function public.complete_diagnostic_onboarding() to authenticated;

-- Atomically persists category self-ratings, uncalibrated readiness state, and activates student on diagnostic skip.
create or replace function public.skip_diagnostic_onboarding(
  p_dsa_level text,
  p_core_cs_level text,
  p_aptitude_level text
)
returns public.readiness_scores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_readiness public.readiness_scores;
  v_topic_count integer;
  v_skip_key text;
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

  if p_dsa_level is null or p_dsa_level not in ('beginner', 'intermediate', 'confident') then
    raise exception 'Invalid dsa skill level' using errcode = '22023';
  end if;

  if p_core_cs_level is null or p_core_cs_level not in ('beginner', 'intermediate', 'confident') then
    raise exception 'Invalid core_cs skill level' using errcode = '22023';
  end if;

  if p_aptitude_level is null or p_aptitude_level not in ('beginner', 'intermediate', 'confident') then
    raise exception 'Invalid aptitude skill level' using errcode = '22023';
  end if;

  perform public.ensure_student();
  perform public.expire_elapsed_target_goals();

  if not exists (
    select 1
    from public.target_goals tg
    where tg.student_id = v_uid
      and tg.status = 'active'
  ) then
    raise exception 'Active target goal is required' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.practice_attempts pa
    where pa.student_id = v_uid
      and pa.source = 'diagnostic'
  ) then
    raise exception 'Diagnostic already completed' using errcode = '22023';
  end if;

  insert into public.skill_profile_entries (student_id, category, level, source)
  values
    (v_uid, 'dsa', p_dsa_level, 'diagnostic_skip'),
    (v_uid, 'core_cs', p_core_cs_level, 'diagnostic_skip'),
    (v_uid, 'aptitude', p_aptitude_level, 'diagnostic_skip')
  on conflict (student_id, category) do update
    set level = excluded.level,
        source = excluded.source,
        updated_at = now();

  select count(*)::integer into v_topic_count
  from public.topic_modules tm
  where tm.status = 'published'
    and tm.archived_at is null;

  if v_topic_count is null or v_topic_count <= 0 then
    v_topic_count := 19;
  end if;

  insert into public.readiness_scores (
    student_id,
    score,
    state,
    scored_attempts_count,
    topic_modules_count,
    topic_breakdown
  )
  values (
    v_uid,
    null,
    'uncalibrated',
    0,
    v_topic_count,
    '{}'::jsonb
  )
  on conflict (student_id) do nothing;

  select * into v_readiness
  from public.readiness_scores rs
  where rs.student_id = v_uid;

  v_skip_key := 'diagnostic_skip:' || v_uid::text;

  insert into public.readiness_snapshots (
    readiness_score_id,
    student_id,
    score,
    state,
    scored_attempts_count,
    topic_modules_count,
    source,
    idempotency_key
  )
  values (
    v_readiness.id,
    v_uid,
    v_readiness.score,
    v_readiness.state,
    v_readiness.scored_attempts_count,
    v_readiness.topic_modules_count,
    'diagnostic_skip',
    v_skip_key
  )
  on conflict (student_id, idempotency_key)
    where idempotency_key is not null
    do nothing;

  update public.students
  set status = 'active'
  where id = v_uid
    and status = 'onboarding';

  return v_readiness;
end;
$$;

revoke all on function public.skip_diagnostic_onboarding(text, text, text) from public, anon;
grant execute on function public.skip_diagnostic_onboarding(text, text, text) to authenticated;

-- Atomically upserts readiness_scores and appends an idempotent readiness_snapshots row (service_role only).
create or replace function public.commit_readiness_update(
  p_student_id uuid,
  p_score numeric,
  p_state text,
  p_scored_attempts_count integer,
  p_topic_modules_count integer,
  p_topic_breakdown jsonb,
  p_source text,
  p_idempotency_key text default null,
  p_computed_at timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_computed_at timestamptz;
  v_score public.readiness_scores;
  v_snapshot public.readiness_snapshots;
begin
  if p_student_id is null then
    raise exception 'Student ID is required' using errcode = '22023';
  end if;

  v_key := nullif(btrim(coalesce(p_idempotency_key, ''), E' \t\r\n'), '');
  v_computed_at := coalesce(p_computed_at, now());

  if v_key is not null then
    select * into v_snapshot
    from public.readiness_snapshots rs
    where rs.student_id = p_student_id
      and rs.idempotency_key = v_key;

    if found then
      select * into v_score
      from public.readiness_scores r
      where r.student_id = p_student_id;

      if found then
        return jsonb_build_object(
          'readiness_score', to_jsonb(v_score),
          'snapshot', to_jsonb(v_snapshot)
        );
      end if;
    end if;
  end if;

  insert into public.readiness_scores (
    student_id,
    score,
    state,
    scored_attempts_count,
    topic_modules_count,
    topic_breakdown,
    computed_at
  )
  values (
    p_student_id,
    p_score,
    p_state,
    p_scored_attempts_count,
    p_topic_modules_count,
    coalesce(p_topic_breakdown, '{}'::jsonb),
    v_computed_at
  )
  on conflict (student_id) do update
    set score = excluded.score,
        state = excluded.state,
        scored_attempts_count = excluded.scored_attempts_count,
        topic_modules_count = excluded.topic_modules_count,
        topic_breakdown = excluded.topic_breakdown,
        computed_at = excluded.computed_at,
        updated_at = now()
  returning * into v_score;

  if v_key is not null then
    insert into public.readiness_snapshots (
      readiness_score_id,
      student_id,
      score,
      state,
      scored_attempts_count,
      topic_modules_count,
      source,
      idempotency_key,
      recorded_at
    )
    values (
      v_score.id,
      p_student_id,
      v_score.score,
      v_score.state,
      v_score.scored_attempts_count,
      v_score.topic_modules_count,
      p_source,
      v_key,
      v_computed_at
    )
    on conflict (student_id, idempotency_key)
      where idempotency_key is not null
      do nothing
    returning * into v_snapshot;

    if not found then
      select * into v_snapshot
      from public.readiness_snapshots rs
      where rs.student_id = p_student_id
        and rs.idempotency_key = v_key;
    end if;
  else
    insert into public.readiness_snapshots (
      readiness_score_id,
      student_id,
      score,
      state,
      scored_attempts_count,
      topic_modules_count,
      source,
      idempotency_key,
      recorded_at
    )
    values (
      v_score.id,
      p_student_id,
      v_score.score,
      v_score.state,
      v_score.scored_attempts_count,
      v_score.topic_modules_count,
      p_source,
      null,
      v_computed_at
    )
    returning * into v_snapshot;
  end if;

  return jsonb_build_object(
    'readiness_score', to_jsonb(v_score),
    'snapshot', to_jsonb(v_snapshot)
  );
end;
$$;

revoke all on function public.commit_readiness_update(uuid, numeric, text, integer, integer, jsonb, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.commit_readiness_update(uuid, numeric, text, integer, integer, jsonb, text, text, timestamptz) to service_role;

-- Atomically verifies active target goal, inserts diagnostic attempts, updates readiness + snapshot,
-- and transitions student status onboarding -> active in a single transaction (service_role only).
create or replace function public.commit_diagnostic_submission(
  p_student_id uuid,
  p_idempotency_key text,
  p_attempts jsonb,
  p_score numeric,
  p_state text,
  p_scored_attempts_count integer,
  p_topic_modules_count integer,
  p_topic_breakdown jsonb,
  p_computed_at timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_student public.students;
  v_effective_tz text;
  v_today date;
  v_expected_count integer;
  v_existing_count integer;
  v_matching_count integer;
  v_attempts_json jsonb;
  v_readiness_result jsonb;
  v_score public.readiness_scores;
begin
  if p_student_id is null then
    raise exception 'Student ID is required' using errcode = '22023';
  end if;

  v_key := nullif(btrim(coalesce(p_idempotency_key, ''), E' \t\r\n'), '');
  if v_key is null or char_length(v_key) > 64 then
    raise exception 'Valid idempotency key is required' using errcode = '22023';
  end if;

  if p_attempts is null or jsonb_typeof(p_attempts) <> 'array' or jsonb_array_length(p_attempts) = 0 then
    raise exception 'Diagnostic attempts array is required' using errcode = '22023';
  end if;

  select * into v_student
  from public.students s
  where s.id = p_student_id
  for update;

  if not found then
    raise exception 'Student not found' using errcode = '22023';
  end if;

  v_effective_tz := public.resolve_valid_timezone(v_student.timezone);
  v_today := (now() at time zone v_effective_tz)::date;

  update public.target_goals
  set status = 'expired'
  where student_id = p_student_id
    and status = 'active'
    and target_date <= v_today;

  if not exists (
    select 1
    from public.target_goals tg
    where tg.student_id = p_student_id
      and tg.status = 'active'
  ) then
    raise exception 'Active target goal is required' using errcode = '22023';
  end if;

  v_expected_count := jsonb_array_length(p_attempts);

  select
    count(*)::integer,
    count(*) filter (where pa.batch_idempotency_key = v_key)::integer
  into v_existing_count, v_matching_count
  from public.practice_attempts pa
  where pa.student_id = p_student_id
    and pa.source = 'diagnostic';

  if v_existing_count > 0 then
    if v_existing_count = v_expected_count and v_matching_count = v_expected_count then
      select coalesce(jsonb_agg(to_jsonb(pa) order by pa.created_at asc, pa.id asc), '[]'::jsonb)
      into v_attempts_json
      from public.practice_attempts pa
      where pa.student_id = p_student_id
        and pa.source = 'diagnostic';

      select * into v_score
      from public.readiness_scores rs
      where rs.student_id = p_student_id;

      if not found then
        v_readiness_result := public.commit_readiness_update(
          p_student_id,
          p_score,
          p_state,
          p_scored_attempts_count,
          p_topic_modules_count,
          p_topic_breakdown,
          'diagnostic',
          v_key,
          p_computed_at
        );
        update public.students
        set status = 'active'
        where id = p_student_id
          and status = 'onboarding';

        return jsonb_build_object(
          'already_committed', true,
          'attempts', v_attempts_json,
          'readiness_score', v_readiness_result -> 'readiness_score'
        );
      end if;

      update public.students
      set status = 'active'
      where id = p_student_id
        and status = 'onboarding';

      return jsonb_build_object(
        'already_committed', true,
        'attempts', v_attempts_json,
        'readiness_score', to_jsonb(v_score)
      );
    end if;

    raise exception 'Diagnostic already completed' using errcode = '22023';
  end if;

  with inserted as (
    insert into public.practice_attempts (
      student_id,
      practice_item_id,
      topic_module_id,
      source,
      format,
      difficulty,
      selected_option_id,
      is_correct,
      is_scored,
      is_self_reported,
      timezone,
      idempotency_key,
      batch_idempotency_key,
      attempted_at
    )
    select
      p_student_id,
      elem ->> 'practice_item_id',
      elem ->> 'topic_module_id',
      'diagnostic',
      elem ->> 'format',
      elem ->> 'difficulty',
      elem ->> 'selected_option_id',
      (elem ->> 'is_correct')::boolean,
      true,
      false,
      elem ->> 'timezone',
      v_key || ':' || (elem ->> 'practice_item_id'),
      v_key,
      coalesce((elem ->> 'attempted_at')::timestamptz, now())
    from jsonb_array_elements(p_attempts) as elem
    returning *
  )
  select coalesce(jsonb_agg(to_jsonb(inserted) order by inserted.created_at asc, inserted.id asc), '[]'::jsonb)
  into v_attempts_json
  from inserted;

  v_readiness_result := public.commit_readiness_update(
    p_student_id,
    p_score,
    p_state,
    p_scored_attempts_count,
    p_topic_modules_count,
    p_topic_breakdown,
    'diagnostic',
    v_key,
    p_computed_at
  );

  update public.students
  set status = 'active'
  where id = p_student_id
    and status = 'onboarding';

  return jsonb_build_object(
    'already_committed', false,
    'attempts', v_attempts_json,
    'readiness_score', v_readiness_result -> 'readiness_score'
  );
end;
$$;

revoke all on function public.commit_diagnostic_submission(uuid, text, jsonb, numeric, text, integer, integer, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.commit_diagnostic_submission(uuid, text, jsonb, numeric, text, integer, integer, jsonb, timestamptz) to service_role;
