-- Zyntra :: 1) schema + tables
create schema if not exists zyntra;
grant usage on schema zyntra to anon, authenticated;

create table if not exists zyntra.super_admins(
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.tenants(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text,
  owner_name text,
  phone text,
  plan text not null default 'trial',
  status text not null default 'trial',
  trial_ends date,
  sub_start date,
  sub_end date,
  amount numeric(10,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.members(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text,
  phone text,
  role text not null default 'assistant',
  active boolean not null default true,
  salary_type text default 'monthly',
  salary_amount numeric(10,2) default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists members_user_uniq on zyntra.members(user_id) where user_id is not null;

create table if not exists zyntra.invites(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  code text not null unique,
  role text not null default 'assistant',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.settings(
  tenant_id uuid primary key references zyntra.tenants(id) on delete cascade,
  center_name text,
  phone text,
  address text,
  logo_url text,
  currency text not null default 'EGP',
  late_after_minutes int not null default 10,
  absence_template text default 'حضرتك، ابنك {student} ما حضرش حصة {group} النهاردة {date}. للتواصل: {center_phone}',
  late_template text default 'حضرتك، ابنك {student} وصل متأخر حصة {group} النهاردة {date}. للتواصل: {center_phone}',
  reminder_template text default 'حضرتك، فيه مبلغ {remaining} جنيه مستحق على {student} لشهر {period}. للتواصل: {center_phone}',
  updated_at timestamptz not null default now()
);

create table if not exists zyntra.branches(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  name text not null,
  address text,
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.rooms(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  branch_id uuid references zyntra.branches(id) on delete set null,
  name text not null,
  capacity int default 0,
  active boolean not null default true
);

create table if not exists zyntra.years(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  name text not null,
  sort_order int default 0,
  active boolean not null default true
);

create table if not exists zyntra.subjects(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  name text not null,
  color text default '#2563eb',
  active boolean not null default true
);

create table if not exists zyntra.groups(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  name text not null,
  subject_id uuid references zyntra.subjects(id) on delete set null,
  year_id uuid references zyntra.years(id) on delete set null,
  teacher_id uuid references zyntra.members(id) on delete set null,
  room_id uuid references zyntra.rooms(id) on delete set null,
  branch_id uuid references zyntra.branches(id) on delete set null,
  days text[] default '{}',
  time_from text,
  time_to text,
  monthly_fee numeric(10,2) default 0,
  capacity int default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.students(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  name text not null,
  code text not null,
  phone text,
  parent_name text,
  parent_phone text,
  year_id uuid references zyntra.years(id) on delete set null,
  branch_id uuid references zyntra.branches(id) on delete set null,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists students_code_uniq on zyntra.students(tenant_id, code);

create table if not exists zyntra.enrollments(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  group_id uuid not null references zyntra.groups(id) on delete cascade,
  student_id uuid not null references zyntra.students(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists enroll_uniq on zyntra.enrollments(group_id, student_id);

create table if not exists zyntra.sessions(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  group_id uuid not null references zyntra.groups(id) on delete cascade,
  session_date date not null,
  time_from text,
  time_to text,
  room_id uuid references zyntra.rooms(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create unique index if not exists session_uniq on zyntra.sessions(group_id, session_date);

create table if not exists zyntra.attendance(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  session_id uuid not null references zyntra.sessions(id) on delete cascade,
  student_id uuid not null references zyntra.students(id) on delete cascade,
  status text not null default 'present',
  marked_at timestamptz not null default now(),
  marked_by uuid
);
create unique index if not exists att_uniq on zyntra.attendance(session_id, student_id);

create table if not exists zyntra.payments(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  student_id uuid not null references zyntra.students(id) on delete cascade,
  group_id uuid references zyntra.groups(id) on delete set null,
  period text,
  amount numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  paid numeric(10,2) not null default 0,
  due_date date,
  method text default 'cash',
  receipt_no text,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.expenses(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  category text not null default 'أخرى',
  amount numeric(10,2) not null default 0,
  expense_date date not null default current_date,
  note text,
  branch_id uuid references zyntra.branches(id) on delete set null,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.salaries(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  member_id uuid not null references zyntra.members(id) on delete cascade,
  period text not null,
  base numeric(10,2) not null default 0,
  bonus numeric(10,2) not null default 0,
  deduction numeric(10,2) not null default 0,
  paid_amount numeric(10,2) not null default 0,
  status text not null default 'pending',
  paid_at date,
  note text
);
create unique index if not exists salary_uniq on zyntra.salaries(member_id, period);

create table if not exists zyntra.exams(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  group_id uuid references zyntra.groups(id) on delete set null,
  title text not null,
  exam_date date not null default current_date,
  max_score numeric(6,2) not null default 20,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists zyntra.exam_scores(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  exam_id uuid not null references zyntra.exams(id) on delete cascade,
  student_id uuid not null references zyntra.students(id) on delete cascade,
  score numeric(6,2),
  note text
);
create unique index if not exists score_uniq on zyntra.exam_scores(exam_id, student_id);

create table if not exists zyntra.activity(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references zyntra.tenants(id) on delete cascade,
  actor_id uuid,
  actor_name text,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);
-- Zyntra :: 2) helper functions + RLS policies + grants

create or replace function zyntra.is_super() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists(select 1 from zyntra.super_admins where user_id = auth.uid());
$$;

create or replace function zyntra.my_tenant() returns uuid
language sql stable security definer set search_path = public, auth as $$
  select tenant_id from zyntra.members where user_id = auth.uid() and active order by created_at limit 1;
$$;

create or replace function zyntra.my_role() returns text
language sql stable security definer set search_path = public, auth as $$
  select role from zyntra.members where user_id = auth.uid() and active order by created_at limit 1;
$$;

create or replace function zyntra.can_read(t uuid) returns boolean
language sql stable as $$ select zyntra.is_super() or (t is not null and t = zyntra.my_tenant()); $$;

create or replace function zyntra.can_write(t uuid) returns boolean
language sql stable as $$ select zyntra.is_super() or (t is not null and t = zyntra.my_tenant() and zyntra.my_role() in ('admin','assistant')); $$;

create or replace function zyntra.can_ops(t uuid) returns boolean
language sql stable as $$ select zyntra.is_super() or (t is not null and t = zyntra.my_tenant() and zyntra.my_role() in ('admin','assistant','teacher')); $$;

create or replace function zyntra.can_admin(t uuid) returns boolean
language sql stable as $$ select zyntra.is_super() or (t is not null and t = zyntra.my_tenant() and zyntra.my_role() = 'admin'); $$;

do $$
declare t text;
begin
  foreach t in array array['branches','rooms','years','subjects','groups','students','enrollments','sessions','attendance','payments','expenses','salaries','exams','exam_scores','activity','settings','invites','members']
  loop
    execute format('alter table zyntra.%I enable row level security', t);
    execute format('drop policy if exists z_read on zyntra.%I', t);
    execute format('drop policy if exists z_ins on zyntra.%I', t);
    execute format('drop policy if exists z_upd on zyntra.%I', t);
    execute format('drop policy if exists z_del on zyntra.%I', t);
    if t in ('attendance','exam_scores','sessions') then
      execute format('create policy z_read on zyntra.%I for select using (zyntra.can_ops(tenant_id))', t);
      execute format('create policy z_ins on zyntra.%I for insert with check (zyntra.can_ops(tenant_id))', t);
      execute format('create policy z_upd on zyntra.%I for update using (zyntra.can_ops(tenant_id)) with check (zyntra.can_ops(tenant_id))', t);
      execute format('create policy z_del on zyntra.%I for delete using (zyntra.can_admin(tenant_id))', t);
    elsif t in ('members','invites','settings','salaries','branches','rooms','years','subjects') then
      execute format('create policy z_read on zyntra.%I for select using (zyntra.can_read(tenant_id))', t);
      execute format('create policy z_ins on zyntra.%I for insert with check (zyntra.can_admin(tenant_id))', t);
      execute format('create policy z_upd on zyntra.%I for update using (zyntra.can_admin(tenant_id)) with check (zyntra.can_admin(tenant_id))', t);
      execute format('create policy z_del on zyntra.%I for delete using (zyntra.can_admin(tenant_id))', t);
    else
      execute format('create policy z_read on zyntra.%I for select using (zyntra.can_read(tenant_id))', t);
      execute format('create policy z_ins on zyntra.%I for insert with check (zyntra.can_write(tenant_id))', t);
      execute format('create policy z_upd on zyntra.%I for update using (zyntra.can_write(tenant_id)) with check (zyntra.can_write(tenant_id))', t);
      execute format('create policy z_del on zyntra.%I for delete using (zyntra.can_admin(tenant_id))', t);
    end if;
    execute format('create index if not exists %I on zyntra.%I(tenant_id)', t||'_tenant_idx', t);
  end loop;
end $$;

alter table zyntra.tenants enable row level security;
drop policy if exists z_read on zyntra.tenants;
drop policy if exists z_upd on zyntra.tenants;
drop policy if exists z_ins on zyntra.tenants;
create policy z_read on zyntra.tenants for select using (zyntra.is_super() or id = zyntra.my_tenant());
create policy z_upd on zyntra.tenants for update using (zyntra.can_admin(id)) with check (zyntra.can_admin(id));
create policy z_ins on zyntra.tenants for insert with check (zyntra.is_super());

alter table zyntra.super_admins enable row level security;
drop policy if exists z_read on zyntra.super_admins;
drop policy if exists z_ins on zyntra.super_admins;
drop policy if exists z_del on zyntra.super_admins;
create policy z_read on zyntra.super_admins for select using (zyntra.is_super());
create policy z_ins on zyntra.super_admins for insert with check (zyntra.is_super());
create policy z_del on zyntra.super_admins for delete using (zyntra.is_super());

grant usage on schema zyntra to authenticated;
revoke all on all tables in schema zyntra from anon;
grant select, insert, update, delete on all tables in schema zyntra to authenticated;
alter default privileges in schema zyntra grant select, insert, update, delete on tables to authenticated;
grant execute on all functions in schema zyntra to authenticated;
-- Zyntra :: 3) app functions

create or replace function zyntra.my_access() returns json
language sql stable security definer set search_path = public, auth as $$
  select json_build_object(
    'uid', auth.uid(),
    'is_super', zyntra.is_super(),
    'role', zyntra.my_role(),
    'tenant', (select to_json(t) from zyntra.tenants t where t.id = zyntra.my_tenant()),
    'member', (select to_json(m) from zyntra.members m where m.user_id = auth.uid() and m.active order by m.created_at limit 1),
    'initialized', exists(select 1 from zyntra.super_admins)
  );
$$;

create or replace function zyntra.bootstrap(p_center text, p_name text, p_phone text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists(select 1 from zyntra.super_admins) then raise exception 'already_initialized'; end if;
  insert into zyntra.super_admins(user_id) values (auth.uid());
  insert into zyntra.tenants(name, owner_name, phone, status, plan, sub_start)
    values (coalesce(nullif(trim(p_center),''),'سنترى'), p_name, p_phone, 'active', 'owner', current_date)
    returning id into v_tid;
  insert into zyntra.members(tenant_id, user_id, name, phone, role, email)
    values (v_tid, auth.uid(), coalesce(nullif(trim(p_name),''),'المدير'), p_phone, 'admin', auth.jwt()->>'email');
  insert into zyntra.settings(tenant_id, center_name, phone) values (v_tid, p_center, p_phone);
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into zyntra.invites(tenant_id, code, role) values (v_tid, v_code, 'assistant');
  return json_build_object('tenant_id', v_tid, 'invite', v_code);
end $$;

create or replace function zyntra.join_with_code(p_code text, p_name text, p_phone text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_inv zyntra.invites; v_tname text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists(select 1 from zyntra.members where user_id = auth.uid()) then raise exception 'already_member'; end if;
  select * into v_inv from zyntra.invites where upper(code) = upper(trim(p_code)) and active limit 1;
  if v_inv.id is null then raise exception 'bad_code'; end if;
  insert into zyntra.members(tenant_id, user_id, name, phone, role, email)
    values (v_inv.tenant_id, auth.uid(), coalesce(nullif(trim(p_name),''),'عضو'), p_phone, v_inv.role, auth.jwt()->>'email');
  select name into v_tname from zyntra.tenants where id = v_inv.tenant_id;
  insert into zyntra.activity(tenant_id, actor_id, actor_name, action, detail)
    values (v_inv.tenant_id, auth.uid(), p_name, 'انضمام', 'عضو جديد بالكود');
  return json_build_object('tenant', v_tname, 'role', v_inv.role);
end $$;

create or replace function zyntra.create_tenant(p_name text, p_owner text, p_phone text, p_plan text, p_end date, p_amount numeric)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_code text; v_status text;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  v_status := case when p_end is null then 'trial' when p_end >= current_date then 'active' else 'late' end;
  insert into zyntra.tenants(name, owner_name, phone, plan, status, sub_start, sub_end, amount)
    values (p_name, p_owner, p_phone, coalesce(p_plan,'basic'), v_status, current_date, p_end, coalesce(p_amount,0))
    returning id into v_tid;
  insert into zyntra.settings(tenant_id, center_name, phone) values (v_tid, p_name, p_phone);
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into zyntra.invites(tenant_id, code, role) values (v_tid, v_code, 'admin');
  return json_build_object('tenant_id', v_tid, 'invite', v_code, 'status', v_status);
end $$;

create or replace function zyntra.set_tenant(p_tenant uuid, p_plan text, p_status text, p_end date, p_amount numeric)
returns json language plpgsql security definer set search_path = public, auth as $$
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  update zyntra.tenants set
    plan = coalesce(p_plan, plan),
    status = coalesce(p_status, status),
    sub_end = coalesce(p_end, sub_end),
    amount = coalesce(p_amount, amount)
  where id = p_tenant;
  return json_build_object('ok', true);
end $$;

create or replace function zyntra.new_invite(p_role text) returns text
language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_code text;
begin
  v_tid := zyntra.my_tenant();
  if v_tid is null then raise exception 'not_allowed'; end if;
  if zyntra.my_role() <> 'admin' then raise exception 'not_allowed'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into zyntra.invites(tenant_id, code, role) values (v_tid, v_code, coalesce(p_role,'assistant'));
  return v_code;
end $$;

grant execute on function zyntra.my_access() to authenticated;
grant execute on function zyntra.bootstrap(text,text,text) to authenticated;
grant execute on function zyntra.join_with_code(text,text,text) to authenticated;
grant execute on function zyntra.create_tenant(text,text,text,text,date,numeric) to authenticated;
grant execute on function zyntra.set_tenant(uuid,text,text,date,numeric) to authenticated;
grant execute on function zyntra.new_invite(text) to authenticated;
revoke execute on function zyntra.my_access() from anon;
revoke execute on function zyntra.bootstrap(text,text,text) from anon;
revoke execute on function zyntra.join_with_code(text,text,text) from anon;
revoke execute on function zyntra.create_tenant(text,text,text,text,date,numeric) from anon;
revoke execute on function zyntra.set_tenant(uuid,text,text,date,numeric) from anon;
revoke execute on function zyntra.new_invite(text) from anon;
-- close the "first signup becomes owner" path: setup code lives server-side
create table if not exists zyntra.platform_config(
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table zyntra.platform_config enable row level security;
revoke all on zyntra.platform_config from anon;
revoke all on zyntra.platform_config from authenticated;

insert into zyntra.platform_config(key, value)
values ('setup_code', 'ZYNTRA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)))
on conflict (key) do nothing;

create or replace function zyntra.bootstrap(p_center text, p_name text, p_phone text, p_code text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists(select 1 from zyntra.super_admins) then raise exception 'already_initialized'; end if;
  if not exists (
    select 1 from zyntra.platform_config
    where key = 'setup_code' and upper(trim(value)) = upper(trim(coalesce(p_code,'')))
  ) then
    raise exception 'bad_setup_code';
  end if;
  insert into zyntra.super_admins(user_id) values (auth.uid());
  insert into zyntra.tenants(name, owner_name, phone, status, plan, sub_start)
    values (coalesce(nullif(trim(p_center),''),'سنترى'), p_name, p_phone, 'active', 'owner', current_date)
    returning id into v_tid;
  insert into zyntra.members(tenant_id, user_id, name, phone, role, email)
    values (v_tid, auth.uid(), coalesce(nullif(trim(p_name),''),'المدير'), p_phone, 'admin', auth.jwt()->>'email');
  insert into zyntra.settings(tenant_id, center_name, phone) values (v_tid, p_center, p_phone);
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into zyntra.invites(tenant_id, code, role) values (v_tid, v_code, 'assistant');
  return json_build_object('tenant_id', v_tid, 'invite', v_code);
end $$;

revoke execute on function zyntra.bootstrap(text,text,text,text) from anon;
grant execute on function zyntra.bootstrap(text,text,text,text) to authenticated;
drop function if exists zyntra.bootstrap(text,text,text);

select value as setup_code from zyntra.platform_config where key = 'setup_code';

-- ============ student / parent portal ============
-- student / parent portal
alter table zyntra.students add column if not exists user_id uuid references auth.users(id) on delete set null;
create unique index if not exists students_user_uniq on zyntra.students(user_id) where user_id is not null;
alter table zyntra.invites add column if not exists student_id uuid references zyntra.students(id) on delete cascade;

create or replace function zyntra.my_student() returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from zyntra.students where user_id = auth.uid() limit 1;
$$;

-- staff-only read for the shared tables (students/parents no longer see the whole center)
create or replace function zyntra.can_read(t uuid) returns boolean
language sql stable as $$
  select zyntra.is_super() or (t is not null and t = zyntra.my_tenant() and zyntra.my_role() in ('admin','assistant','teacher'));
$$;

drop policy if exists z_stu_self on zyntra.students;
drop policy if exists z_stu_att on zyntra.attendance;
drop policy if exists z_stu_pay on zyntra.payments;
drop policy if exists z_stu_scores on zyntra.exam_scores;
drop policy if exists z_stu_enr on zyntra.enrollments;
drop policy if exists z_stu_grp on zyntra.groups;
drop policy if exists z_stu_sess on zyntra.sessions;
drop policy if exists z_stu_exam on zyntra.exams;
drop policy if exists z_stu_set on zyntra.settings;

create policy z_stu_self on zyntra.students for select using (user_id = auth.uid());
create policy z_stu_att on zyntra.attendance for select using (student_id = zyntra.my_student());
create policy z_stu_pay on zyntra.payments for select using (student_id = zyntra.my_student());
create policy z_stu_scores on zyntra.exam_scores for select using (student_id = zyntra.my_student());
create policy z_stu_enr on zyntra.enrollments for select using (student_id = zyntra.my_student());
create policy z_stu_grp on zyntra.groups for select using (id in (select group_id from zyntra.enrollments where student_id = zyntra.my_student()));
create policy z_stu_sess on zyntra.sessions for select using (group_id in (select group_id from zyntra.enrollments where student_id = zyntra.my_student()));
create policy z_stu_exam on zyntra.exams for select using (group_id in (select group_id from zyntra.enrollments where student_id = zyntra.my_student()));
create policy z_stu_set on zyntra.settings for select using (tenant_id = zyntra.my_tenant());

-- join: student invite binds the account to the student record
create or replace function zyntra.join_with_code(p_code text, p_name text, p_phone text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_inv zyntra.invites; v_tname text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists(select 1 from zyntra.members where user_id = auth.uid()) then raise exception 'already_member'; end if;
  select * into v_inv from zyntra.invites where upper(code) = upper(trim(p_code)) and active limit 1;
  if v_inv.id is null then raise exception 'bad_code'; end if;
  insert into zyntra.members(tenant_id, user_id, name, phone, role, email)
    values (v_inv.tenant_id, auth.uid(), coalesce(nullif(trim(p_name),''),'عضو'), p_phone, v_inv.role, auth.jwt()->>'email');
  if v_inv.student_id is not null then
    update zyntra.students set user_id = auth.uid() where id = v_inv.student_id and user_id is null;
  end if;
  select name into v_tname from zyntra.tenants where id = v_inv.tenant_id;
  insert into zyntra.activity(tenant_id, actor_id, actor_name, action, detail)
    values (v_inv.tenant_id, auth.uid(), p_name, 'انضمام', 'عضو جديد بالكود');
  return json_build_object('tenant', v_tname, 'role', v_inv.role);
end $$;

create or replace function zyntra.student_invite(p_student uuid, p_role text default 'student')
returns text language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_code text;
begin
  v_tid := zyntra.my_tenant();
  if v_tid is null or zyntra.my_role() <> 'admin' then raise exception 'not_allowed'; end if;
  if not exists(select 1 from zyntra.students where id = p_student and tenant_id = v_tid) then raise exception 'not_allowed'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into zyntra.invites(tenant_id, code, role, student_id)
    values (v_tid, v_code, case when p_role = 'parent' then 'parent' else 'student' end, p_student);
  return v_code;
end $$;

grant execute on function zyntra.my_student() to authenticated;
grant execute on function zyntra.student_invite(uuid,text) to authenticated;
revoke execute on function zyntra.student_invite(uuid,text) from anon;

select (select count(*) from pg_policies where schemaname='zyntra') as policies,
       (select count(*) from pg_policies where schemaname='zyntra' and policyname like 'z\_stu\_%') as student_policies;
