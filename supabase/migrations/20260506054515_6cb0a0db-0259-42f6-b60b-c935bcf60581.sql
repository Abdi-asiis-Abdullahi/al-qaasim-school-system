alter table public.exams
  add column if not exists start_time time,
  add column if not exists duration_minutes integer,
  add column if not exists room text,
  add column if not exists instructions text,
  add column if not exists teacher_id uuid references public.teachers(id) on delete set null;

alter table public.marks
  add column if not exists exam_id uuid references public.exams(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists last_edited_by uuid references auth.users(id) on delete set null,
  add column if not exists last_edited_at timestamptz;

create index if not exists exams_teacher_id_idx on public.exams(teacher_id);
create index if not exists exams_class_id_idx on public.exams(class_id);
create index if not exists marks_exam_id_idx on public.marks(exam_id);
create index if not exists marks_entered_by_idx on public.marks(entered_by);
create index if not exists marks_last_edited_by_idx on public.marks(last_edited_by);

create or replace function public.teacher_has_subject_access(_user_id uuid, _subject text, _class_id uuid)
returns boolean
language sql
stable
security definer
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
security definer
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
security definer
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

drop trigger if exists trg_marks_set_audit_fields on public.marks;
create trigger trg_marks_set_audit_fields
before update on public.marks
for each row
execute function public.set_mark_audit_fields();

drop policy if exists "exams_admin_teacher_write" on public.exams;
drop policy if exists "exams_read_auth" on public.exams;

create policy "exams_read_auth"
on public.exams
for select
to authenticated
using (
  public.has_role(auth.uid(), 'admin')
  or public.has_role(auth.uid(), 'student')
  or (
    public.has_role(auth.uid(), 'teacher')
    and (
      (teacher_id is not null and exists (
        select 1 from public.teachers t where t.id = exams.teacher_id and t.user_id = auth.uid()
      ))
      or public.teacher_has_subject_access(auth.uid(), subject, class_id)
    )
  )
);

create policy "exams_admin_teacher_write"
on public.exams
for all
to authenticated
using (
  public.has_role(auth.uid(), 'admin')
  or (
    public.has_role(auth.uid(), 'teacher')
    and (
      (teacher_id is not null and exists (
        select 1 from public.teachers t where t.id = exams.teacher_id and t.user_id = auth.uid()
      ))
      or public.teacher_has_subject_access(auth.uid(), subject, class_id)
    )
  )
)
with check (
  public.has_role(auth.uid(), 'admin')
  or (
    public.has_role(auth.uid(), 'teacher')
    and (
      (teacher_id is not null and exists (
        select 1 from public.teachers t where t.id = exams.teacher_id and t.user_id = auth.uid()
      ))
      or public.teacher_has_subject_access(auth.uid(), subject, class_id)
    )
  )
);

drop policy if exists "marks_read" on public.marks;
drop policy if exists "marks_teacher_write" on public.marks;

create policy "marks_read"
on public.marks
for select
to authenticated
using (
  public.has_role(auth.uid(), 'admin')
  or (
    public.has_role(auth.uid(), 'teacher')
    and (
      (exam_id is not null and public.teacher_has_exam_access(auth.uid(), exam_id))
      or public.teacher_has_subject_access(auth.uid(), subject, null)
      or exists (
        select 1
        from public.students s
        join public.teachers t on t.user_id = auth.uid()
        where s.id = marks.student_id
          and s.class_id is not distinct from (
            select e.class_id from public.exams e where e.id = marks.exam_id
          )
          and lower(coalesce(t.subject, '')) = lower(coalesce(marks.subject, ''))
      )
    )
  )
  or exists (
    select 1
    from public.students s
    where s.id = marks.student_id and s.user_id = auth.uid()
  )
);

create policy "marks_teacher_write"
on public.marks
for all
to authenticated
using (
  public.has_role(auth.uid(), 'admin')
  or (
    public.has_role(auth.uid(), 'teacher')
    and (
      (exam_id is not null and public.teacher_has_exam_access(auth.uid(), exam_id))
      or public.teacher_has_subject_access(auth.uid(), subject, null)
    )
  )
)
with check (
  public.has_role(auth.uid(), 'admin')
  or (
    public.has_role(auth.uid(), 'teacher')
    and (
      (exam_id is not null and public.teacher_has_exam_access(auth.uid(), exam_id))
      or public.teacher_has_subject_access(auth.uid(), subject, null)
    )
  )
);

update public.exams e
set teacher_id = t.id
from public.teachers t
where e.teacher_id is null
  and lower(coalesce(e.subject, '')) = lower(coalesce(t.subject, ''));

update public.marks m
set exam_id = e.id
from public.exams e
where m.exam_id is null
  and lower(coalesce(m.subject, '')) = lower(coalesce(e.subject, ''))
  and m.exam_type = e.exam_type
  and m.exam_date = e.exam_date;