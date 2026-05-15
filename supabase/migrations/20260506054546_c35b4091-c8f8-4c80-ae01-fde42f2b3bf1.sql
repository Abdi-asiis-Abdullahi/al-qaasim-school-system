create or replace function public.teacher_has_subject_access(_user_id uuid, _subject text, _class_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.teachers t
    left join public.subjects s on s.teacher_id = t.id
    where t.user_id = _user_id
      and (
        lower(coalesce(t.subject, '')) = lower(coalesce(_subject, ''))
        or (
          lower(coalesce(s.name, '')) = lower(coalesce(_subject, ''))
          and (_class_id is null or s.class_id is null or s.class_id = _class_id)
        )
      )
  )
$$;

create or replace function public.teacher_has_exam_access(_user_id uuid, _exam_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.exams e
    left join public.teachers t on t.id = e.teacher_id
    where e.id = _exam_id
      and (
        t.user_id = _user_id
        or public.teacher_has_subject_access(_user_id, e.subject, e.class_id)
      )
  )
$$;

create or replace function public.set_mark_audit_fields()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  if tg_op = 'UPDATE' then
    new.last_edited_at = now();
    if new.last_edited_by is null then
      new.last_edited_by = auth.uid();
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.teacher_has_subject_access(uuid, text, uuid) from anon, public;
revoke execute on function public.teacher_has_exam_access(uuid, uuid) from anon, public;
revoke execute on function public.set_mark_audit_fields() from anon, public;