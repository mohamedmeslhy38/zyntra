-- ENGMS :: subscription requests (public form) + owner handling
create table if not exists zyntra.leads(
  id uuid primary key default gen_random_uuid(),
  center_name text not null,
  owner_name text,
  phone text not null,
  students_expected int,
  city text,
  notes text,
  status text not null default 'new',
  tenant_id uuid references zyntra.tenants(id) on delete set null,
  code text,
  code_months int,
  code_expires date,
  created_at timestamptz not null default now(),
  replied_at timestamptz,
  replied_by uuid
);
create index if not exists leads_status_idx on zyntra.leads(status, created_at desc);

alter table zyntra.leads enable row level security;
drop policy if exists leads_owner_read on zyntra.leads;
create policy leads_owner_read on zyntra.leads for select to authenticated using (zyntra.is_super());
revoke all on zyntra.leads from anon;
revoke all on zyntra.leads from authenticated;

-- public: insert only, through this function (rate limited, validated)
create or replace function zyntra.request_subscription(
  p_center text, p_owner text, p_phone text, p_students int, p_city text, p_notes text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v_phone text; v_dup int; v_id uuid;
begin
  if coalesce(trim(p_center), '') = '' then raise exception 'center_required'; end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if length(v_phone) < 10 then raise exception 'phone_required'; end if;
  if length(trim(p_center)) > 120 or length(coalesce(p_notes, '')) > 1000 then raise exception 'too_long'; end if;
  if not zyntra.rate_hit('lead:' || v_phone, 3, 3600) then raise exception 'too_many_requests'; end if;
  if not zyntra.rate_hit('lead-all', 60, 3600) then raise exception 'too_many_requests'; end if;
  select count(*) into v_dup from zyntra.leads
    where phone = v_phone and created_at > now() - interval '6 hours' and status <> 'closed';
  if v_dup > 0 then return json_build_object('ok', true, 'duplicate', true); end if;
  insert into zyntra.leads(center_name, owner_name, phone, students_expected, city, notes)
  values (trim(p_center), nullif(trim(coalesce(p_owner, '')), ''), v_phone,
          case when coalesce(p_students, 0) between 1 and 100000 then p_students else null end,
          nullif(trim(coalesce(p_city, '')), ''), nullif(trim(coalesce(p_notes, '')), ''))
  returning id into v_id;
  return json_build_object('ok', true, 'id', v_id);
end $$;

-- owner: read all requests
create or replace function zyntra.admin_leads() returns json
language plpgsql security definer set search_path = public, auth as $$
declare r json;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select id, center_name, owner_name, phone, students_expected, city, notes, status,
           tenant_id, code, code_months, code_expires, created_at, replied_at
    from zyntra.leads order by created_at desc limit 300
  ) x;
  return r;
end $$;

-- owner: attach the generated code to the request
create or replace function zyntra.admin_lead_link(p_id uuid, p_tenant uuid, p_code text, p_months int, p_expires date)
returns json language plpgsql security definer set search_path = public, auth as $$
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  update zyntra.leads set tenant_id = p_tenant, code = p_code, code_months = p_months,
    code_expires = p_expires, status = 'replied', replied_at = now(), replied_by = auth.uid()
  where id = p_id;
  perform zyntra.admin_log_add(p_tenant, 'طلب اشتراك', 'اتولّد كود واتربط بالطلب · ' || coalesce(p_code, ''));
  return json_build_object('ok', true);
end $$;

-- owner: change request status
create or replace function zyntra.admin_lead_status(p_id uuid, p_status text)
returns json language plpgsql security definer set search_path = public, auth as $$
declare v text;
begin
  if not zyntra.is_super() then raise exception 'not_allowed'; end if;
  v := case when p_status in ('new','replied','closed') then p_status else 'new' end;
  update zyntra.leads set status = v,
    replied_at = case when v = 'replied' then coalesce(replied_at, now()) else replied_at end,
    replied_by = case when v = 'replied' then coalesce(replied_by, auth.uid()) else replied_by end
  where id = p_id;
  return json_build_object('ok', true, 'status', v);
end $$;

grant execute on function zyntra.request_subscription(text,text,text,int,text,text) to anon;
grant execute on function zyntra.request_subscription(text,text,text,int,text,text) to authenticated;
grant execute on function zyntra.admin_leads() to authenticated;
grant execute on function zyntra.admin_lead_link(uuid,uuid,text,int,date) to authenticated;
grant execute on function zyntra.admin_lead_status(uuid,text) to authenticated;

select 'leads ready' as status;
