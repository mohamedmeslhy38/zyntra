-- ENGMS :: hardening 3 — anon has no schema access at all (except keep-alive)
revoke all on all tables in schema zyntra from anon;
revoke all on all sequences in schema zyntra from anon;
revoke all on all functions in schema zyntra from anon;
alter default privileges in schema zyntra revoke all on tables from anon;
alter default privileges in schema zyntra revoke all on sequences from anon;
alter default privileges in schema zyntra revoke execute on functions from anon;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'zyntra' and p.proname = 'zyntra_ping'
  loop
    execute format('grant execute on function %s to anon', r.sig);
  end loop;
end $$;

select 'hardening3 ready' as status;
