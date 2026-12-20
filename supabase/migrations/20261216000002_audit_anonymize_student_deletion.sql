-- Story 1.4: Allow single-shot sha256 anonymization of audit_events.resource_id
-- when resource_type = 'student', alongside existing actor_hash anonymization.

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
      or new.metadata is distinct from old.metadata
      or new.occurred_at is distinct from old.occurred_at
    then
      raise exception 'audit_events is append-only; non-anonymization columns cannot be modified'
        using errcode = '42501';
    end if;

    if new.resource_id is distinct from old.resource_id then
      if old.resource_type <> 'student'
        or old.resource_id ~ '^sha256:[0-9a-f]{64}$'
        or new.resource_id is null
        or new.resource_id !~ '^sha256:[0-9a-f]{64}$'
      then
        raise exception 'audit_events resource_id can only be anonymized once with a sha256 hash when resource_type is student'
          using errcode = '42501';
      end if;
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

create index if not exists audit_events_student_resource_id_idx
  on public.audit_events (resource_id)
  where resource_type = 'student';

