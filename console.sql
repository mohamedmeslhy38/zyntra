-- ENGMS :: Super Admin Console (owner console) v2
-- subscription duration lives on the code; activation starts the clock
-- every function checks zyntra.is_super() server-side

-- ---------- 1) invite codes lifecycle ----------
alter table zyntra.invites add column if not exists status text not null default 'available';
alter table zyntra.invites add column if not exists used_at timestamptz;
alter table zyntra.invites add column if not exists used_by uuid;
alter table zyntra.invites add column if not exists used_by_email text;
alter table zyntra.invites add column if not exists created_by uuid;
alter table zyntra.invites add column if not exists expires_at date;
alter table zyntra.invites add column if not exists months int not null default 1;
alter table zyntra.invites add column if not exists days_valid int not null default 14;

update zyntra.invites set status = 'revoked' where active = false and status = 'available';
create index if not exists invites_tenant_status_idx on zyntra.invites(tenant_id, status);

-- ---------- 2) tenant subscription fields ----------
alter table zyntra.tenants add column if not exists months int not null default 1;
alter table zyntra.tenants add column if not exists activated_at timestamptz;

-- ---------- 3) platform settings (code validity window) ----------
insert into zyntra.platform_config(key, value) values ('code_valid_days', '14')
on conflict (key) do nothing;

-- ---------- 4) platform audit log ----------
create table if not exists zyntra.admin_log(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references zyntra.tenants(id) on delete set null,
  actor_id uuid,
  actor_email text,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);
alter table zyntra.admin_log enable row level security;
drop policy if exists admin_log_owner_read on zyntra.admin_log;
create policy admin_log_owner_read on zyntra.admin_log for select to authenticated using (zyntra.is_super());
revoke all on zyntra.admin_log from anon;
grant select on zyntra.admin_log to authenticated;

-- ---------- 5) helpers ----------
create or replace function zyntra.gen_invite_code() returns text
language sql volatile as $$
  select 'ENGMS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,4))
      || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,4));
$$;

create or replace function zyntra.code_valid_days() returns int
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select value::int from zyntra.platform_config where key = 'code_valid_days'), 14);
$$;

create or replace function zyntra.admin_log_add(p_tenant uuid, p_action text, p_detail text)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  insert into zyntra.admin_log(tenant_id, actor_id, actor_email, action, detail)
  values (p_tenant, auth.uid(), coalesce(auth.jwt()->>'email',''), p_action, coalesce(p_detail,''));
end $$;

create or replace function zyntra.admin_make_code(p_tenant uuid, p_months int default 1, p_days int default null)
returns text language plpgsql security definer set search_path = public, auth as $$
declare v_code text; v_days int;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  v_days := coalesce(p_days, zyntra.code_valid_days());
  loop
    v_code := zyntra.gen_invite_code();
    exit when not exists (select 1 from zyntra.invites where upper(code) = upper(v_code));
  end loop;
  insert into zyntra.invites(tenant_id, code, role, status, active, created_by, expires_at, months, days_valid)
  values (p_tenant, v_code, 'admin', 'available', true, auth.uid(),
          current_date + v_days, greatest(coalesce(p_months,1),1), v_days);
  perform zyntra.admin_log_add(p_tenant, 'كود جديد',
    v_code || ' · ' || greatest(coalesce(p_months,1),1) || ' شهر · صالح ' || v_days || ' يوم');
  return v_code;
end $$;

-- ---------- 6) overview ----------
create or replace function zyntra.admin_overview() returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select json_build_object(
    'tenants',      (select count(*) from zyntra.tenants),
    'active',       (select count(*) from zyntra.tenants where status = 'active'),
    'pending',      (select count(*) from zyntra.tenants where status = 'pending'),
    'trial',        (select count(*) from zyntra.tenants where status = 'trial'),
    'suspended',    (select count(*) from zyntra.tenants where status = 'suspended'),
    'expired',      (select count(*) from zyntra.tenants
                      where status in ('expired','late')
                         or (status not in ('suspended','pending') and sub_end is not null and sub_end < current_date)),
    'collected',    (select coalesce(sum(paid),0) from zyntra.payments),
    'due',          (select coalesce(sum(greatest(0, coalesce(amount,0) - coalesce(discount,0) - coalesce(paid,0))),0) from zyntra.payments),
    'students',     (select count(*) from zyntra.students),
    'members',      (select count(*) from zyntra.members),
    'open_codes',   (select count(*) from zyntra.invites where role = 'admin' and status = 'available'
                      and (expires_at is null or expires_at >= current_date)),
    'used_codes',   (select count(*) from zyntra.invites where role = 'admin' and status = 'used'),
    'subs_value',   (select coalesce(sum(amount),0) from zyntra.tenants where status = 'active' and plan <> 'owner'),
    'expiring_soon',(select count(*) from zyntra.tenants where sub_end is not null
                      and sub_end between current_date and current_date + 14 and status not in ('suspended','pending')),
    'code_valid_days', zyntra.code_valid_days()
  ) into r;
  return r;
end $$;

-- ---------- 7) tenants list ----------
create or replace function zyntra.admin_tenants() returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select t.id, t.name, t.owner_name, t.phone, t.plan, t.status,
           t.months, t.trial_ends, t.sub_start, t.sub_end, t.activated_at, t.amount, t.notes, t.created_at,
           case when t.sub_end is null then null else (t.sub_end - current_date) end as days_left,
           (select count(*) from zyntra.students s where s.tenant_id = t.id) as students,
           (select count(*) from zyntra.members m where m.tenant_id = t.id) as members,
           (select coalesce(sum(p.paid),0) from zyntra.payments p where p.tenant_id = t.id) as collected,
           (select coalesce(sum(greatest(0, coalesce(p.amount,0) - coalesce(p.discount,0) - coalesce(p.paid,0))),0)
              from zyntra.payments p where p.tenant_id = t.id) as due,
           (select max(u.last_sign_in_at) from zyntra.members m join auth.users u on u.id = m.user_id
             where m.tenant_id = t.id) as last_login,
           (select count(*) from zyntra.invites i where i.tenant_id = t.id and i.role = 'admin'
              and i.status = 'available' and (i.expires_at is null or i.expires_at >= current_date)) as open_codes,
           (select i.code from zyntra.invites i where i.tenant_id = t.id and i.role = 'admin'
              and i.status = 'available' and (i.expires_at is null or i.expires_at >= current_date)
              order by i.created_at desc limit 1) as open_code,
           (select max(i.used_at) from zyntra.invites i where i.tenant_id = t.id and i.role = 'admin') as code_used_at
    from zyntra.tenants t
  ) x;
  return r;
end $$;

-- ---------- 8) tenant detail ----------
create or replace function zyntra.admin_tenant(p_id uuid) returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select json_build_object(
    'tenant', (select row_to_json(t) from zyntra.tenants t where t.id = p_id),
    'stats', json_build_object(
       'students', (select count(*) from zyntra.students s where s.tenant_id = p_id),
       'groups',   (select count(*) from zyntra.groups g where g.tenant_id = p_id),
       'collected',(select coalesce(sum(paid),0) from zyntra.payments p where p.tenant_id = p_id),
       'due',      (select coalesce(sum(greatest(0, coalesce(amount,0) - coalesce(discount,0) - coalesce(paid,0))),0)
                      from zyntra.payments p where p.tenant_id = p_id)
    ),
    'members', (select coalesce(json_agg(m order by m.created_at), '[]'::json) from (
        select mm.id, mm.name, mm.role, mm.email, mm.phone, mm.created_at, u.last_sign_in_at
        from zyntra.members mm left join auth.users u on u.id = mm.user_id
        where mm.tenant_id = p_id
      ) m),
    'codes', (select coalesce(json_agg(c order by c.created_at desc), '[]'::json) from (
        select i.id, i.code, i.status, i.months, i.days_valid, i.created_at, i.expires_at, i.used_at, i.used_by_email,
               case when i.status = 'available' and i.expires_at is not null and i.expires_at < current_date
                    then 'expired' else i.status end as display_status
        from zyntra.invites i where i.tenant_id = p_id and i.role = 'admin'
      ) c),
    'log', (select coalesce(json_agg(l order by l.created_at desc), '[]'::json) from (
        select a.id, a.action, a.detail, a.actor_email, a.created_at
        from zyntra.admin_log a where a.tenant_id = p_id order by a.created_at desc limit 20
      ) l)
  ) into r;
  return r;
end $$;

-- ---------- 9) create / update subscriber ----------
create or replace function zyntra.admin_save_tenant(
  p_id uuid, p_name text, p_owner text, p_phone text, p_plan text,
  p_months int, p_amount numeric, p_status text, p_notes text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_id uuid; v_status text; v_code text; v_days int; v_old zyntra.tenants;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'name_required'; end if;
  v_days := zyntra.code_valid_days();

  if p_id is null then
    v_status := coalesce(nullif(trim(p_status),''),'pending');
    insert into zyntra.tenants(name, owner_name, phone, plan, status, months, amount, notes)
      values (trim(p_name), p_owner, p_phone, coalesce(nullif(p_plan,''),'basic'), v_status,
              greatest(coalesce(p_months,1),1), coalesce(p_amount,0), p_notes)
      returning id into v_id;
    insert into zyntra.settings(tenant_id, center_name, phone) values (v_id, trim(p_name), p_phone);
    v_code := zyntra.admin_make_code(v_id, greatest(coalesce(p_months,1),1), v_days);
    perform zyntra.admin_log_add(v_id, 'إنشاء سنتر',
      trim(p_name) || ' · ' || coalesce(p_owner,'') || ' · ' || coalesce(p_phone,'') ||
      ' · ' || greatest(coalesce(p_months,1),1) || ' شهر');
    return json_build_object('tenant_id', v_id, 'code', v_code, 'status', v_status,
      'months', greatest(coalesce(p_months,1),1), 'code_valid_days', v_days);
  end if;

  select * into v_old from zyntra.tenants where id = p_id;
  if v_old.id is null then raise exception 'tenant_not_found'; end if;
  update zyntra.tenants set
    name = trim(p_name),
    owner_name = coalesce(p_owner, owner_name),
    phone = coalesce(p_phone, phone),
    plan = coalesce(nullif(p_plan,''), plan),
    status = coalesce(nullif(p_status,''), status),
    amount = coalesce(p_amount, amount),
    notes = coalesce(p_notes, notes)
  where id = p_id;
  perform zyntra.admin_log_add(p_id, 'تعديل بيانات', trim(p_name));
  return json_build_object('ok', true);
end $$;

-- ---------- 10) renew / status ----------
create or replace function zyntra.admin_renew(p_tenant uuid, p_months int, p_amount numeric)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_base date; v_end date; v_t zyntra.tenants; v_months int;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select * into v_t from zyntra.tenants where id = p_tenant;
  if v_t.id is null then raise exception 'tenant_not_found'; end if;
  v_months := greatest(coalesce(p_months,1),1);
  v_base := greatest(coalesce(v_t.sub_end, current_date), current_date);
  v_end := (v_base + (v_months || ' months')::interval)::date;
  update zyntra.tenants set
    sub_end = v_end,
    sub_start = coalesce(sub_start, current_date),
    activated_at = coalesce(activated_at, now()),
    months = v_months,
    status = 'active',
    plan = case when plan = 'trial' then 'basic' else plan end,
    amount = coalesce(p_amount, amount)
  where id = p_tenant;
  perform zyntra.admin_log_add(p_tenant, 'تجديد',
    v_months || ' شهر · حتى ' || to_char(v_end,'YYYY-MM-DD') || ' · ' || coalesce(p_amount,0) || ' جنيه');
  return json_build_object('ok', true, 'sub_end', v_end);
end $$;

create or replace function zyntra.admin_set_status(p_tenant uuid, p_status text)
returns json language plpgsql security definer set search_path = public, auth as $$
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if p_status not in ('active','trial','expired','suspended','late','pending') then raise exception 'bad_status'; end if;
  update zyntra.tenants set status = p_status where id = p_tenant;
  if not found then raise exception 'tenant_not_found'; end if;
  perform zyntra.admin_log_add(p_tenant, 'تغيير الحالة', p_status);
  return json_build_object('ok', true);
end $$;

-- ---------- 11) codes ----------
create or replace function zyntra.admin_codes(p_tenant uuid default null) returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select coalesce(json_agg(c order by c.created_at desc), '[]'::json) into r from (
    select i.id, i.code, i.tenant_id, t.name as tenant_name, t.owner_name, t.phone,
           case when i.status = 'available' and i.expires_at is not null and i.expires_at < current_date
                then 'expired' else i.status end as status,
           i.months, i.days_valid, i.created_at, i.expires_at, i.used_at, i.used_by_email
    from zyntra.invites i join zyntra.tenants t on t.id = i.tenant_id
    where i.role = 'admin' and (p_tenant is null or i.tenant_id = p_tenant)
    limit 500
  ) c;
  return r;
end $$;

create or replace function zyntra.admin_revoke_code(p_id uuid) returns json
language plpgsql security definer set search_path = public, auth as $$
declare v_row zyntra.invites;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select * into v_row from zyntra.invites where id = p_id and role = 'admin';
  if v_row.id is null then raise exception 'code_not_found'; end if;
  if v_row.status <> 'available' then raise exception 'code_not_available'; end if;
  update zyntra.invites set status = 'revoked', active = false where id = p_id;
  perform zyntra.admin_log_add(v_row.tenant_id, 'إلغاء كود', v_row.code);
  return json_build_object('ok', true);
end $$;

create or replace function zyntra.admin_extend_code(p_id uuid, p_days int) returns json
language plpgsql security definer set search_path = public, auth as $$
declare v_row zyntra.invites; v_new date;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select * into v_row from zyntra.invites where id = p_id and role = 'admin';
  if v_row.id is null then raise exception 'code_not_found'; end if;
  if v_row.status <> 'available' then raise exception 'code_not_available'; end if;
  v_new := greatest(coalesce(v_row.expires_at, current_date), current_date) + greatest(coalesce(p_days,1),1);
  update zyntra.invites set expires_at = v_new, days_valid = greatest(coalesce(p_days,1),1) where id = p_id;
  perform zyntra.admin_log_add(v_row.tenant_id, 'تمديد صلاحية كود', v_row.code || ' · لحد ' || to_char(v_new,'YYYY-MM-DD'));
  return json_build_object('ok', true, 'expires_at', v_new);
end $$;

create or replace function zyntra.admin_new_code(p_tenant uuid, p_months int default 1, p_days int default null)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_code text;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if not exists (select 1 from zyntra.tenants where id = p_tenant) then raise exception 'tenant_not_found'; end if;
  v_code := zyntra.admin_make_code(p_tenant, p_months, p_days);
  return json_build_object('code', v_code, 'months', greatest(coalesce(p_months,1),1));
end $$;

-- ---------- 12) platform log + settings ----------
create or replace function zyntra.admin_log_list(p_limit int default 100) returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select coalesce(json_agg(l order by l.created_at desc), '[]'::json) into r from (
    select a.id, a.action, a.detail, a.actor_email, a.created_at, a.tenant_id, t.name as tenant_name
    from zyntra.admin_log a left join zyntra.tenants t on t.id = a.tenant_id
    order by a.created_at desc limit greatest(coalesce(p_limit,100),1)
  ) l;
  return r;
end $$;

create or replace function zyntra.admin_config() returns json
language plpgsql security definer set search_path = public, auth as $$
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  return json_build_object('code_valid_days', zyntra.code_valid_days());
end $$;

create or replace function zyntra.admin_set_config(p_key text, p_value text) returns json
language plpgsql security definer set search_path = public, auth as $$
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if p_key = 'code_valid_days' then
    if coalesce(p_value,'') !~ '^[0-9]+$' or p_value::int < 1 or p_value::int > 365 then
      raise exception 'bad_value';
    end if;
  else
    raise exception 'bad_key';
  end if;
  insert into zyntra.platform_config(key, value) values (p_key, p_value)
  on conflict (key) do update set value = excluded.value;
  perform zyntra.admin_log_add(null, 'إعدادات النظام', p_key || ' = ' || p_value);
  return json_build_object('ok', true);
end $$;

-- ---------- 13) redeeming a code activates the subscription ----------
create or replace function zyntra.join_with_code(p_code text, p_name text, p_phone text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_inv zyntra.invites; v_tname text; v_start date; v_end date;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists(select 1 from zyntra.members where user_id = auth.uid()) then raise exception 'already_member'; end if;
  select * into v_inv from zyntra.invites
    where upper(code) = upper(trim(p_code)) and role = 'admin' and status = 'available' and active
      and (expires_at is null or expires_at >= current_date)
    limit 1;
  if v_inv.id is null then raise exception 'bad_code'; end if;
  insert into zyntra.members(tenant_id, user_id, name, phone, role, email)
    values (v_inv.tenant_id, auth.uid(), coalesce(nullif(trim(p_name),''),'عضو'), p_phone, v_inv.role, auth.jwt()->>'email');
  update zyntra.invites
    set status = 'used', active = false, used_at = now(), used_by = auth.uid(),
        used_by_email = coalesce(auth.jwt()->>'email','')
    where id = v_inv.id;
  v_start := current_date;
  v_end := (v_start + (greatest(coalesce(v_inv.months,1),1) || ' months')::interval)::date;
  update zyntra.tenants set
    sub_start = coalesce(sub_start, v_start),
    sub_end = greatest(coalesce(sub_end, v_end), v_end),
    activated_at = coalesce(activated_at, now()),
    months = greatest(coalesce(v_inv.months,1),1),
    status = 'active',
    plan = case when plan = 'trial' then 'basic' else plan end
  where id = v_inv.tenant_id;
  select name into v_tname from zyntra.tenants where id = v_inv.tenant_id;
  insert into zyntra.activity(tenant_id, actor_id, actor_name, action, detail)
    values (v_inv.tenant_id, auth.uid(), p_name, 'انضمام', 'صاحب السنتر فعّل حسابه بالكود');
  perform zyntra.admin_log_add(v_inv.tenant_id, 'كود اتستخدم',
    v_inv.code || ' · ' || coalesce(auth.jwt()->>'email','') || ' · لحد ' || to_char(v_end,'YYYY-MM-DD'));
  return json_build_object('tenant', v_tname, 'role', v_inv.role, 'sub_end', v_end);
end $$;

-- ---------- 14) privileges ----------
grant execute on function zyntra.admin_overview() to authenticated;
grant execute on function zyntra.admin_tenants() to authenticated;
grant execute on function zyntra.admin_tenant(uuid) to authenticated;
grant execute on function zyntra.admin_save_tenant(uuid,text,text,text,text,int,numeric,text,text) to authenticated;
grant execute on function zyntra.admin_renew(uuid,int,numeric) to authenticated;
grant execute on function zyntra.admin_set_status(uuid,text) to authenticated;
grant execute on function zyntra.admin_codes(uuid) to authenticated;
grant execute on function zyntra.admin_revoke_code(uuid) to authenticated;
grant execute on function zyntra.admin_new_code(uuid,int,int) to authenticated;
grant execute on function zyntra.admin_extend_code(uuid,int) to authenticated;
grant execute on function zyntra.admin_log_list(int) to authenticated;
grant execute on function zyntra.admin_config() to authenticated;
grant execute on function zyntra.admin_set_config(text,text) to authenticated;

revoke execute on function zyntra.admin_overview() from anon;
revoke execute on function zyntra.admin_tenants() from anon;
revoke execute on function zyntra.admin_tenant(uuid) from anon;
revoke execute on function zyntra.admin_save_tenant(uuid,text,text,text,text,int,numeric,text,text) from anon;
revoke execute on function zyntra.admin_renew(uuid,int,numeric) from anon;
revoke execute on function zyntra.admin_set_status(uuid,text) from anon;
revoke execute on function zyntra.admin_codes(uuid) from anon;
revoke execute on function zyntra.admin_revoke_code(uuid) from anon;
revoke execute on function zyntra.admin_new_code(uuid,int,int) from anon;
revoke execute on function zyntra.admin_extend_code(uuid,int) from anon;
revoke execute on function zyntra.admin_log_list(int) from anon;
revoke execute on function zyntra.admin_config() from anon;
revoke execute on function zyntra.admin_set_config(text,text) from anon;

revoke execute on function zyntra.gen_invite_code() from anon, authenticated;
revoke execute on function zyntra.admin_log_add(uuid,text,text) from anon, authenticated;
revoke execute on function zyntra.admin_make_code(uuid,int,int) from anon, authenticated;
revoke execute on function zyntra.code_valid_days() from anon, authenticated;

select 'console v2 ready' as status;

-- ---------- 17) owner full backup (Excel) ----------
create or replace function zyntra.admin_backup() returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select json_build_object(
    'taken_at', now(),
    'tenants',    (select coalesce(json_agg(x order by x.created_at), '[]'::json) from zyntra.tenants x),
    'settings',   (select coalesce(json_agg(x), '[]'::json) from zyntra.settings x),
    'members',    (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (select id, tenant_id, name, role, email, phone, active, created_at from zyntra.members) x),
    'students',   (select coalesce(json_agg(x), '[]'::json) from zyntra.students x),
    'groups',     (select coalesce(json_agg(x), '[]'::json) from zyntra.groups x),
    'enrollments',(select coalesce(json_agg(x), '[]'::json) from zyntra.enrollments x),
    'sessions',   (select coalesce(json_agg(x), '[]'::json) from zyntra.sessions x),
    'attendance', (select coalesce(json_agg(x), '[]'::json) from zyntra.attendance x),
    'payments',   (select coalesce(json_agg(x), '[]'::json) from zyntra.payments x),
    'expenses',   (select coalesce(json_agg(x), '[]'::json) from zyntra.expenses x),
    'salaries',   (select coalesce(json_agg(x), '[]'::json) from zyntra.salaries x),
    'exams',      (select coalesce(json_agg(x), '[]'::json) from zyntra.exams x),
    'exam_scores',(select coalesce(json_agg(x), '[]'::json) from zyntra.exam_scores x),
    'invites',    (select coalesce(json_agg(x), '[]'::json) from (select id, tenant_id, code, role, status, months, days_valid, created_at, expires_at, used_at, used_by_email from zyntra.invites) x),
    'activity',   (select coalesce(json_agg(x), '[]'::json) from zyntra.activity x),
    'admin_log',  (select coalesce(json_agg(x), '[]'::json) from zyntra.admin_log x)
  ) into r;
  return r;
end $$;
grant execute on function zyntra.admin_backup() to authenticated;
revoke all on function zyntra.admin_backup() from anon;

select 'backup rpc ready' as status;
