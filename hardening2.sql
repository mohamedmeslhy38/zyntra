-- ENGMS :: hardening pass 2 — privilege escalation closed at the column level

-- 1) members: no self-promotion, no identity swap
create or replace function zyntra.members_guard() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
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

-- 2) column-level writes: identity columns are untouchable from the client
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ') into cols
  from information_schema.columns
  where table_schema = 'zyntra' and table_name = 'members'
    and column_name not in ('id', 'user_id', 'tenant_id', 'created_at');
  execute 'revoke update on zyntra.members from authenticated';
  if cols is not null then execute 'grant update (' || cols || ') on zyntra.members to authenticated'; end if;

  select string_agg(quote_ident(column_name), ', ') into cols
  from information_schema.columns
  where table_schema = 'zyntra' and table_name = 'students'
    and column_name not in ('id', 'user_id', 'tenant_id', 'created_at');
  execute 'revoke update on zyntra.students from authenticated';
  if cols is not null then execute 'grant update (' || cols || ') on zyntra.students to authenticated'; end if;
end $$;

-- 3) invites: no direct writes, no direct identity changes
revoke insert, update, delete on zyntra.invites from authenticated;

-- 4) anon: nothing but the keep-alive
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'zyntra'
  loop
    if r.proname <> 'zyntra_ping' then
      execute format('revoke execute on function %s from anon', r.sig);
    end if;
  end loop;
end $$;

select 'hardening2 ready' as status;
