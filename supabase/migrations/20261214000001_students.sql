-- Story 1.1: Student profile table, row-level security, signup trigger, and self-heal helper.

create table if not exists public.students (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  status text not null default 'onboarding' check (status in ('onboarding', 'active', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_students_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists students_set_updated_at on public.students;
create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_students_updated_at();

alter table public.students enable row level security;

-- Own-row SELECT only; writes happen via signup trigger or SECURITY DEFINER function.
revoke all on public.students from anon;
revoke insert, update, delete on public.students from authenticated;
grant select on public.students to authenticated;

drop policy if exists "students_select_own" on public.students;
create policy "students_select_own"
  on public.students
  for select
  to authenticated
  using (auth.uid() = id);

create or replace function public.extract_student_display_name(meta jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    coalesce(
      nullif(btrim(meta ->> 'first_name'), ''),
      nullif(btrim(meta ->> 'given_name'), ''),
      nullif(
        split_part(
          regexp_replace(
            btrim(coalesce(meta ->> 'full_name', meta ->> 'name', '')),
            '\s+',
            ' ',
            'g'
          ),
          ' ',
          1
        ),
        ''
      ),
      ''
    ),
    80
  );
$$;

revoke all on function public.extract_student_display_name(jsonb) from public;
revoke all on function public.extract_student_display_name(jsonb) from anon;
revoke all on function public.extract_student_display_name(jsonb) from authenticated;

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

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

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

  if found then
    return v_student;
  end if;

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

  return v_student;
end;
$$;

revoke all on function public.ensure_student() from public;
revoke all on function public.ensure_student() from anon;
grant execute on function public.ensure_student() to authenticated;
