-- ENGMS :: hardening pass (RLS, grants, triggers, rate limit, audit lock-down)

-- ---------- 1) helper: my member id ----------
create or replace function zyntra.my_member_id() returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from zyntra.members where user_id = auth.uid() limit 1;
$$;

-- ---------- 2) server-side rate limiting ----------
create table if not exists zyntra.rate_limits(
  key text primary key,
  hits int not null default 0,
  window_start timestamptz not null default now()
);
alter table zyntra.rate_limits enable row level security;
revoke all on zyntra.rate_limits from anon, authenticated;

create or replace function zyntra.rate_hit(p_key text, p_max int, p_window_sec int) returns boolean
language plpgsql security definer set search_path = public, auth as $$
declare v_hits int;
begin
  insert into zyntra.rate_limits(key, hits, window_start) values (p_key, 0, now())
    on conflict (key) do nothing;
  update zyntra.rate_limits set
    hits = case when window_start < now() - (p_window_sec || ' seconds')::interval then 1 else hits + 1 end,
    window_start = case when window_start < now() - (p_window_sec || ' seconds')::interval then now() else window_start end
  where key = p_key
  returning hits into v_hits;
  return coalesce(v_hits, 1) <= p_max;
end $$;

-- ---------- 3) audit writes only through definer functions ----------
create or replace function zyntra.log_activity(p_action text, p_detail text) returns json
language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_name text;
begin
  v_tid := zyntra.my_tenant();
  if v_tid is null or auth.uid() is null then raise exception 'not_allowed'; end if;
  select name into v_name from zyntra.members where user_id = auth.uid() limit 1;
  insert into zyntra.activity(tenant_id, actor_id, actor_name, action, detail)
  values (v_tid, auth.uid(), coalesce(v_name,''), left(coalesce(p_action,''),120), left(coalesce(p_detail,''),500));
  return json_build_object('ok', true);
end $$;

create or replace function zyntra.revoke_invite(p_id uuid) returns json
language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid;
begin
  v_tid := zyntra.my_tenant();
  if v_tid is null or zyntra.my_role() <> 'admin' then raise exception 'not_allowed'; end if;
  update zyntra.invites set active = false, status = 'revoked'
    where id = p_id and tenant_id = v_tid and status = 'available';
  return json_build_object('ok', true);
end $$;

create or replace function zyntra.rename_tenant(p_name text) returns json
language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid;
begin
  v_tid := zyntra.my_tenant();
  if v_tid is null or zyntra.my_role() <> 'admin' then raise exception 'not_allowed'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'name_required'; end if;
  update zyntra.tenants set name = trim(p_name) where id = v_tid;
  return json_build_object('ok', true);
end $$;

-- ---------- 4) membership guard (no self-promotion, no hijacking) ----------
create or replace function zyntra.members_guard() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' then
    if new.tenant_id <> old.tenant_id then raise exception 'tenant_change_denied'; end if;
    if new.user_id is distinct from old.user_id then raise exception 'user_change_denied'; end if;
    if new.id = zyntra.my_member_id() and new.role <> old.role then raise exception 'self_role_denied'; end if;
  end if;
  if new.role not in ('admin','teacher','assistant') then raise exception 'bad_role'; end if;
  return new;
end $$;

drop trigger if exists members_guard_trg on zyntra.members;
create trigger members_guard_trg before insert or update on zyntra.members
for each row execute function zyntra.members_guard();

-- ---------- 5) codes: rate limit + no re-use ----------
create or replace function zyntra.join_with_code(p_code text, p_name text, p_phone text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_inv zyntra.invites; v_tname text; v_start date; v_end date;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not zyntra.rate_hit('code:' || auth.uid()::text, 8, 600) then raise exception 'too_many_attempts'; end if;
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
    where id = v_inv.id and status = 'available';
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

create or replace function zyntra.bootstrap(p_center text, p_name text, p_phone text, p_code text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_tid uuid; v_code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not zyntra.rate_hit('boot:' || auth.uid()::text, 5, 3600) then raise exception 'too_many_attempts'; end if;
  if exists(select 1 from zyntra.super_admins) then raise exception 'already_initialized'; end if;
  if not exists (
    select 1 from zyntra.platform_config
    where key = 'setup_code' and upper(trim(value)) = upper(trim(coalesce(p_code,'')))
  ) then
    raise exception 'bad_setup_code';
  end if;
  insert into zyntra.super_admins(user_id) values (auth.uid());
  insert into zyntra.tenants(name, owner_name, phone, status, plan, sub_start, months)
    values (coalesce(nullif(trim(p_center),''),'سنترى'), p_name, p_phone, 'active', 'owner', current_date, 0)
    returning id into v_tid;
  insert into zyntra.members(tenant_id, user_id, name, phone, role, email)
    values (v_tid, auth.uid(), coalesce(nullif(trim(p_name),''),'المدير'), p_phone, 'admin', auth.jwt()->>'email');
  insert into zyntra.settings(tenant_id, center_name, phone) values (v_tid, p_center, p_phone);
  v_code := zyntra.admin_make_code(v_tid, 1, 30);
  return json_build_object('tenant_id', v_tid, 'invite', v_code);
end $$;

-- ---------- 6) grants: nothing runs for anon, nothing public ----------
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'zyntra'
  loop
    execute 'revoke execute on function ' || r.sig || ' from public';
  end loop;
end $$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'zyntra'
  loop
    execute format('grant execute on function %s to authenticated', r.sig);
    if r.proname = 'zyntra_ping' then
      execute format('grant execute on function %s to anon', r.sig);
    end if;
  end loop;
end $$;

-- internal helpers: not callable by clients
revoke execute on function zyntra.rate_hit(text,int,int) from authenticated;
revoke execute on function zyntra.admin_log_add(uuid,text,text) from authenticated;
revoke execute on function zyntra.admin_make_code(uuid,int,int) from authenticated;
revoke execute on function zyntra.gen_invite_code() from authenticated;
revoke execute on function zyntra.code_valid_days() from authenticated;
revoke execute on function zyntra.members_guard() from authenticated;

-- tables: writes only where the app genuinely needs them
revoke insert, update, delete on zyntra.activity from authenticated;
revoke insert, update, delete on zyntra.admin_log from authenticated;
revoke insert, update, delete on zyntra.invites from authenticated;
revoke insert, update, delete on zyntra.tenants from authenticated;
revoke insert, update, delete on zyntra.super_admins from authenticated;
revoke all on zyntra.backups from authenticated;
grant select on zyntra.backups to authenticated;
revoke all on zyntra.platform_config from authenticated;
revoke all on zyntra.platform_config from anon;
revoke all on zyntra.rate_limits from anon;
revoke all on zyntra.super_admins from anon;
revoke all on zyntra.backups from anon;
revoke all on zyntra.admin_log from anon;

-- backups + dump: owner only
drop policy if exists backups_owner_read on zyntra.backups;
alter table zyntra.backups enable row level security;
create policy backups_owner_read on zyntra.backups for select to authenticated using (zyntra.is_super());

select 'hardening ready' as status;
