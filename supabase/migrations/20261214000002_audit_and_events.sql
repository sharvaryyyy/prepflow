-- Story 1.5: Authorization audit log (audit_events), activation telemetry (events, log_event),
-- and student_created emission in handle_new_auth_user() / ensure_student().

create or replace function public.jsonb_has_pii_keys(payload jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_key text;
  v_val jsonb;
  v_elem jsonb;
  v_normalized text;
begin
  if payload is null then
    return false;
  end if;

  if jsonb_typeof(payload) = 'object' then
    for v_key, v_val in select * from jsonb_each(payload) loop
      v_normalized := regexp_replace(lower(v_key), '[^a-z0-9]', '', 'g');
      if v_normalized in (
        'name',
        'email',
        'firstname',
        'displayname',
        'fullname',
        'givenname',
        'lastname',
        'familyname',
        'phone',
        'useremail'
      ) then
        return true;
      end if;

      if public.jsonb_has_pii_keys(v_val) then
        return true;
      end if;
    end loop;
  elsif jsonb_typeof(payload) = 'array' then
    for v_elem in select * from jsonb_array_elements(payload) loop
      if public.jsonb_has_pii_keys(v_elem) then
        return true;
      end if;
    end loop;
  end if;

  return false;
end;
$$;

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null default 'authz_denied' check (event_type in ('authz_denied')),
  actor_student_id uuid references public.students (id) on delete set null,
  actor_hash text check (actor_hash is null or char_length(btrim(actor_hash)) > 0),
  resource_type text not null check (char_length(btrim(resource_type)) > 0),
  resource_id text not null check (char_length(btrim(resource_id)) > 0),
  metadata jsonb not null default '{}'::jsonb check (
    jsonb_typeof(metadata) = 'object' and not public.jsonb_has_pii_keys(metadata)
  ),
  occurred_at timestamptz not null default now()
);

create index if not exists audit_events_actor_student_id_idx
  on public.audit_events (actor_student_id)
  where actor_student_id is not null;

create index if not exists audit_events_occurred_at_idx
  on public.audit_events (occurred_at desc);

create or replace function public.guard_audit_events_immutability()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'audit_events is append-only and cannot be deleted'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id
      or new.event_type is distinct from old.event_type
      or new.resource_type is distinct from old.resource_type
      or new.resource_id is distinct from old.resource_id
      or new.metadata is distinct from old.metadata
      or new.occurred_at is distinct from old.occurred_at
    then
      raise exception 'audit_events is append-only; non-anonymization columns cannot be modified'
        using errcode = '42501';
    end if;

    if new.actor_student_id is not null and new.actor_student_id is distinct from old.actor_student_id then
      raise exception 'audit_events actor_student_id can only be cleared for anonymization'
        using errcode = '42501';
    end if;

    if new.actor_hash is distinct from old.actor_hash then
      if old.actor_hash is not null or new.actor_hash is null or new.actor_student_id is not null then
        raise exception 'audit_events actor_hash can only be set once when actor_student_id is null'
          using errcode = '42501';
      end if;
    end if;

    return new;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_audit_events_immutability() from public, anon, authenticated;

drop trigger if exists audit_events_immutability on public.audit_events;
create trigger audit_events_immutability
  before update or delete on public.audit_events
  for each row execute function public.guard_audit_events_immutability();

alter table public.audit_events enable row level security;

-- Zero anon/authenticated access; writes happen only via service_role admin client.
revoke all on public.audit_events from public, anon, authenticated;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  name text not null check (
    name in (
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
    )
  ),
  props jsonb not null default '{}'::jsonb check (
    jsonb_typeof(props) = 'object' and not public.jsonb_has_pii_keys(props)
  ),
  occurred_at timestamptz not null default now()
);

create unique index if not exists events_once_per_student_idx
  on public.events (student_id, name)
  where name in ('student_created', 'onboarding_started');

create index if not exists events_student_occurred_at_idx
  on public.events (student_id, occurred_at desc);

create index if not exists events_name_occurred_at_idx
  on public.events (name, occurred_at desc);

alter table public.events enable row level security;

-- Zero anon/authenticated table access; runtime writes go through SECURITY DEFINER log_event().
revoke all on public.events from public, anon, authenticated;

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

  if event_name in ('student_created', 'onboarding_started') then
    insert into public.events (student_id, name, props)
    values (v_uid, event_name, v_props)
    on conflict (student_id, name)
      where name in ('student_created', 'onboarding_started')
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
    where name in ('student_created', 'onboarding_started')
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
    where name in ('student_created', 'onboarding_started')
    do nothing;

  return v_student;
end;
$$;

revoke all on function public.ensure_student() from public, anon;
grant execute on function public.ensure_student() to authenticated;
