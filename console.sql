-- ENGMS :: Super Admin Console (owner console)
-- owner-only RPCs; every function checks zyntra.is_super() server-side

-- ---------- 1) invite codes lifecycle ----------
alter table zyntra.invites add column if not exists status text not null default 'available';
alter table zyntra.invites add column if not exists used_at timestamptz;
alter table zyntra.invites add column if not exists used_by uuid;
alter table zyntra.invites add column if not exists used_by_email text;
alter table zyntra.invites add column if not exists created_by uuid;
alter table zyntra.invites add column if not exists expires_at date;

update zyntra.invites set status = 'revoked' where active = false and status = 'available';
create index if not exists invites_tenant_status_idx on zyntra.invites(tenant_id, status);

-- ---------- 2) platform audit log ----------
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

-- ---------- 3) helpers ----------
create or replace function zyntra.gen_invite_code() returns text
language sql volatile as $$
  select 'ENGMS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,4))
      || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,4));
$$;

create or replace function zyntra.admin_log_add(p_tenant uuid, p_action text, p_detail text)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  insert into zyntra.admin_log(tenant_id, actor_id, actor_email, action, detail)
  values (p_tenant, auth.uid(), coalesce(auth.jwt()->>'email',''), p_action, coalesce(p_detail,''));
end $$;

create or replace function zyntra.admin_make_code(p_tenant uuid, p_days int default 30)
returns text language plpgsql security definer set search_path = public, auth as $$
declare v_code text;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  loop
    v_code := zyntra.gen_invite_code();
    exit when not exists (select 1 from zyntra.invites where upper(code) = upper(v_code));
  end loop;
  insert into zyntra.invites(tenant_id, code, role, status, active, created_by, expires_at)
  values (p_tenant, v_code, 'admin', 'available', true, auth.uid(),
          case when coalesce(p_days,0) > 0 then current_date + coalesce(p_days,30) else null end);
  perform zyntra.admin_log_add(p_tenant, 'كود جديد', v_code);
  return v_code;
end $$;

-- ---------- 4) overview ----------
create or replace function zyntra.admin_overview() returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select json_build_object(
    'tenants',      (select count(*) from zyntra.tenants),
    'active',       (select count(*) from zyntra.tenants where status = 'active'),
    'trial',        (select count(*) from zyntra.tenants where status = 'trial'),
    'suspended',    (select count(*) from zyntra.tenants where status = 'suspended'),
    'expired',      (select count(*) from zyntra.tenants
                      where status in ('expired','late')
                         or (status <> 'suspended' and sub_end is not null and sub_end < current_date)),
    'collected',    (select coalesce(sum(paid),0) from zyntra.payments),
    'due',          (select coalesce(sum(greatest(0, coalesce(amount,0) - coalesce(discount,0) - coalesce(paid,0))),0) from zyntra.payments),
    'students',     (select count(*) from zyntra.students),
    'members',      (select count(*) from zyntra.members),
    'open_codes',   (select count(*) from zyntra.invites where role = 'admin' and status = 'available'
                      and (expires_at is null or expires_at >= current_date)),
    'used_codes',   (select count(*) from zyntra.invites where role = 'admin' and status = 'used'),
    'mrr',          (select coalesce(sum(amount),0) from zyntra.tenants where status = 'active' and plan <> 'owner'),
    'expiring_soon',(select count(*) from zyntra.tenants where sub_end is not null
                      and sub_end between current_date and current_date + 14 and status <> 'suspended')
  ) into r;
  return r;
end $$;

-- ---------- 5) tenants list ----------
create or replace function zyntra.admin_tenants() returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select t.id, t.name, t.owner_name, t.phone, t.plan, t.status,
           t.trial_ends, t.sub_start, t.sub_end, t.amount, t.notes, t.created_at,
           (select count(*) from zyntra.students s where s.tenant_id = t.id) as students,
           (select count(*) from zyntra.members m where m.tenant_id = t.id) as members,
           (select coalesce(sum(p.paid),0) from zyntra.payments p where p.tenant_id = t.id) as collected,
           (select coalesce(sum(greatest(0, coalesce(p.amount,0) - coalesce(p.discount,0) - coalesce(p.paid,0))),0)
              from zyntra.payments p where p.tenant_id = t.id) as due,
           (select max(u.last_sign_in_at) from zyntra.members m join auth.users u on u.id = m.user_id
             where m.tenant_id = t.id) as last_login,
           (select count(*) from zyntra.invites i where i.tenant_id = t.id and i.role = 'admin'
              and i.status = 'available' and (i.expires_at is null or i.expires_at >= current_date)) as open_codes,
           (select max(i.used_at) from zyntra.invites i where i.tenant_id = t.id and i.role = 'admin') as code_used_at
    from zyntra.tenants t
  ) x;
  return r;
end $$;

-- ---------- 6) tenant detail ----------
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
        select mm.id, mm.name, mm.role, mm.email, mm.phone, u.last_sign_in_at
        from zyntra.members mm left join auth.users u on u.id = mm.user_id
        where mm.tenant_id = p_id
      ) m),
    'codes', (select coalesce(json_agg(c order by c.created_at desc), '[]'::json) from (
        select i.id, i.code, i.status, i.created_at, i.expires_at, i.used_at, i.used_by_email
        from zyntra.invites i where i.tenant_id = p_id and i.role = 'admin'
      ) c),
    'log', (select coalesce(json_agg(l order by l.created_at desc), '[]'::json) from (
        select a.id, a.action, a.detail, a.actor_email, a.created_at
        from zyntra.admin_log a where a.tenant_id = p_id order by a.created_at desc limit 20
      ) l)
  ) into r;
  return r;
end $$;

-- ---------- 7) create / update subscriber ----------
create or replace function zyntra.admin_save_tenant(
  p_id uuid, p_name text, p_owner text, p_phone text, p_plan text,
  p_months int, p_amount numeric, p_status text, p_notes text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_id uuid; v_end date; v_status text; v_code text; v_old zyntra.tenants;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'name_required'; end if;

  if p_id is null then
    v_end := case when coalesce(p_months,0) > 0
                  then (current_date + (coalesce(p_months,0) || ' months')::interval)::date else null end;
    v_status := coalesce(nullif(trim(p_status),''),
                  case when v_end is null then 'trial' when v_end >= current_date then 'active' else 'expired' end);
    insert into zyntra.tenants(name, owner_name, phone, plan, status, sub_start, sub_end, amount, notes)
      values (trim(p_name), p_owner, p_phone, coalesce(nullif(p_plan,''),'basic'), v_status,
              case when v_end is null then null else current_date end, v_end, coalesce(p_amount,0), p_notes)
      returning id into v_id;
    insert into zyntra.settings(tenant_id, center_name, phone) values (v_id, trim(p_name), p_phone);
    v_code := zyntra.admin_make_code(v_id, 30);
    perform zyntra.admin_log_add(v_id, 'إنشاء سنتر', trim(p_name) || ' · ' || coalesce(p_owner,'') || ' · ' || coalesce(p_phone,''));
    return json_build_object('tenant_id', v_id, 'code', v_code, 'status', v_status);
  end if;

  select * into v_old from zyntra.tenants where id = p_id;
  if v_old.id is null then raise exception 'tenant_not_found'; end if;
  update zyntra.tenants set
    name = trim(p_name),
    owner_name = coalesce(p_owner, owner_name),
    phone = coalesce(p_phone, phone),
    plan = coalesce(nullif(p_plan,''), plan),
    status = coalesce(nullif(p_status,''), status),
    sub_end = coalesce(v_old.sub_end, sub_end),
    amount = coalesce(p_amount, amount),
    notes = coalesce(p_notes, notes)
  where id = p_id;
  perform zyntra.admin_log_add(p_id, 'تعديل بيانات', trim(p_name));
  return json_build_object('ok', true);
end $$;

-- ---------- 8) renew / status ----------
create or replace function zyntra.admin_renew(p_tenant uuid, p_months int, p_amount numeric)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_base date; v_end date; v_t zyntra.tenants;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select * into v_t from zyntra.tenants where id = p_tenant;
  if v_t.id is null then raise exception 'tenant_not_found'; end if;
  v_base := greatest(coalesce(v_t.sub_end, current_date), current_date);
  v_end := (v_base + (greatest(coalesce(p_months,1),1) || ' months')::interval)::date;
  update zyntra.tenants set
    sub_end = v_end,
    sub_start = coalesce(sub_start, current_date),
    status = 'active',
    plan = case when plan = 'trial' then 'basic' else plan end,
    amount = coalesce(p_amount, amount)
  where id = p_tenant;
  perform zyntra.admin_log_add(p_tenant, 'تجديد',
    greatest(coalesce(p_months,1),1) || ' شهر · حتى ' || to_char(v_end,'YYYY-MM-DD') || ' · ' || coalesce(p_amount,0) || ' جنيه');
  return json_build_object('ok', true, 'sub_end', v_end);
end $$;

create or replace function zyntra.admin_set_status(p_tenant uuid, p_status text)
returns json language plpgsql security definer set search_path = public, auth as $$
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if p_status not in ('active','trial','expired','suspended','late') then raise exception 'bad_status'; end if;
  update zyntra.tenants set status = p_status where id = p_tenant;
  if not found then raise exception 'tenant_not_found'; end if;
  perform zyntra.admin_log_add(p_tenant, 'تغيير الحالة', p_status);
  return json_build_object('ok', true);
end $$;

-- ---------- 9) codes ----------
create or replace function zyntra.admin_codes(p_tenant uuid default null) returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select coalesce(json_agg(c order by c.created_at desc), '[]'::json) into r from (
    select i.id, i.code, i.tenant_id, t.name as tenant_name, t.owner_name, t.phone,
           case when i.status = 'available' and i.expires_at is not null and i.expires_at < current_date
                then 'expired' else i.status end as status,
           i.created_at, i.expires_at, i.used_at, i.used_by_email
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

create or replace function zyntra.admin_new_code(p_tenant uuid, p_days int default 30) returns json
language plpgsql security definer set search_path = public, auth as $$
declare v_code text;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  if not exists (select 1 from zyntra.tenants where id = p_tenant) then raise exception 'tenant_not_found'; end if;
  v_code := zyntra.admin_make_code(p_tenant, p_days);
  return json_build_object('code', v_code);
end $$;

-- ---------- 10) platform log ----------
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

-- ---------- 11) redeeming a code consumes it ----------
create or replace function zyntra.join_with_code(p_code text, p_name text, p_phone text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_inv zyntra.invites; v_tname text;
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
  select name into v_tname from zyntra.tenants where id = v_inv.tenant_id;
  insert into zyntra.activity(tenant_id, actor_id, actor_name, action, detail)
    values (v_inv.tenant_id, auth.uid(), p_name, 'انضمام', 'صاحب السنتر فعّل حسابه بالكود');
  perform zyntra.admin_log_add(v_inv.tenant_id, 'كود اتستخدم', v_inv.code || ' · ' || coalesce(auth.jwt()->>'email',''));
  return json_build_object('tenant', v_tname, 'role', v_inv.role);
end $$;

-- ---------- 12) privileges ----------
grant execute on function zyntra.admin_overview() to authenticated;
grant execute on function zyntra.admin_tenants() to authenticated;
grant execute on function zyntra.admin_tenant(uuid) to authenticated;
grant execute on function zyntra.admin_save_tenant(uuid,text,text,text,text,int,numeric,text,text) to authenticated;
grant execute on function zyntra.admin_renew(uuid,int,numeric) to authenticated;
grant execute on function zyntra.admin_set_status(uuid,text) to authenticated;
grant execute on function zyntra.admin_codes(uuid) to authenticated;
grant execute on function zyntra.admin_revoke_code(uuid) to authenticated;
grant execute on function zyntra.admin_new_code(uuid,int) to authenticated;
grant execute on function zyntra.admin_log_list(int) to authenticated;
revoke execute on function zyntra.admin_overview() from anon;
revoke execute on function zyntra.admin_tenants() from anon;
revoke execute on function zyntra.admin_tenant(uuid) from anon;
revoke execute on function zyntra.admin_save_tenant(uuid,text,text,text,text,int,numeric,text,text) from anon;
revoke execute on function zyntra.admin_renew(uuid,int,numeric) from anon;
revoke execute on function zyntra.admin_set_status(uuid,text) from anon;
revoke execute on function zyntra.admin_codes(uuid) from anon;
revoke execute on function zyntra.admin_revoke_code(uuid) from anon;
revoke execute on function zyntra.admin_new_code(uuid,int) from anon;
revoke execute on function zyntra.admin_log_list(int) from anon;
revoke execute on function zyntra.gen_invite_code() from anon;
revoke execute on function zyntra.admin_log_add(uuid,text,text) from anon;
revoke execute on function zyntra.admin_make_code(uuid,int) from anon;
revoke execute on function zyntra.gen_invite_code() from authenticated;
revoke execute on function zyntra.admin_log_add(uuid,text,text) from authenticated;
revoke execute on function zyntra.admin_make_code(uuid,int) from authenticated;

select 'console ready' as status;
