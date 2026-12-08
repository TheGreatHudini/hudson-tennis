-- Retire the old offers while retaining all references and purchase balances.
-- Keep the current quote on pending requests before changing catalog prices.
alter table public.booking_requests add column quoted_cents integer check (quoted_cents > 0);
update public.booking_requests as r
set quoted_cents = p.cents * r.participants
from public.pricing as p
where r.status = 'pending' and p.lesson_type = r.lesson_type and p.duration = r.duration;

alter table public.pricing drop constraint pricing_lesson_type_check,
  add check (lesson_type in ('private', 'group', 'play'));
alter table public.lessons drop constraint lessons_lesson_type_check,
  add check (lesson_type in ('private', 'group', 'play'));
-- Replace both original request checks (type and participant count).
do $$
declare item record;
begin
  for item in
    select conname from pg_constraint
    where conrelid = 'public.booking_requests'::regclass
      and contype = 'c' and pg_get_constraintdef(oid) like '%lesson_type%'
  loop
    execute format('alter table public.booking_requests drop constraint %I', item.conname);
  end loop;
end $$;
alter table public.booking_requests
  add check ((lesson_type in ('private', 'play') and participants = 1)
    or (lesson_type = 'group' and participants between 2 and 4));

update public.pricing set enabled = false where duration not in (60, 90);
alter table public.pricing add check (not enabled or duration in (60, 90));
insert into public.pricing (lesson_type, duration, cents, approved, enabled) values
  ('private', 60, 3000, true, true), ('private', 90, 4500, true, true),
  ('group', 60, 2500, true, true), ('group', 90, 3750, true, true),
  ('play', 60, 3000, true, true), ('play', 90, 4500, true, true)
on conflict (lesson_type, duration) do update
set cents = excluded.cents, approved = excluded.approved, enabled = excluded.enabled;

update public.packages set enabled = false;
alter table public.packages add check (not enabled or lessons in (5, 10));
insert into public.packages (lesson_type, lessons, cents) values
  ('private', 5, 13500), ('private', 10, 25000),
  ('group', 5, 11500), ('group', 10, 20000);

-- Capture the server price and recheck package availability in the request transaction.
create function public.quote_booking_request() returns trigger
language plpgsql set search_path = '' as $$
begin
  select cents * new.participants into new.quoted_cents
  from public.pricing
  where lesson_type = new.lesson_type and duration = new.duration and approved and enabled
  for share;
  if new.quoted_cents is null then
    raise exception 'Lesson option is unavailable';
  end if;
  if new.package_id is not null then
    perform 1 from public.packages where id = new.package_id
      and lesson_type = new.lesson_type and enabled and new.duration = 60
    for share;
    if not found then raise exception 'Package is unavailable'; end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.quote_booking_request() from public, anon, authenticated;
grant execute on function public.quote_booking_request() to service_role;
create trigger quote_booking_request before insert on public.booking_requests
for each row execute function public.quote_booking_request();

-- Keep the existing authorization, scheduling, and ledger transaction.
-- Approval uses the request quote, including pending legacy durations.
create or replace function public.admin_action(p_actor uuid,p_action text,p_data jsonb) returns jsonb language plpgsql set search_path='' as $$
 declare r public.booking_requests;l public.lessons;s public.business_settings;p public.package_purchases;pkg public.packages;c public.customers;new_id uuid;start_at timestamptz;price int;paid int;delta int;begin
 perform public.assert_admin(p_actor);perform pg_advisory_xact_lock(748291);select * into s from public.business_settings where id;
 if p_action='approve' then
 select * into r from public.booking_requests where id=(p_data->>'id')::uuid for update;
 if r.id is null or r.status<>'pending' then raise exception 'Request is no longer pending';end if;
 select * into c from public.customers where id=r.customer_id;
 if exists(select 1 from public.blocked_customers where customer_id=c.id) or c.additional_verification then raise exception 'Resolve customer verification or block before approval';end if;
 start_at=coalesce(nullif(p_data->>'local_time','')::timestamp at time zone 'America/Los_Angeles',r.preferred_at);
 perform public.check_slot(start_at,r.duration,(p_data->>'court_id')::uuid,r.adult_rackets,r.junior_rackets);
 price := r.quoted_cents;
 if price is null then raise exception 'Price is unavailable';end if;
 if nullif(p_data->>'purchase_id','') is not null then
 select * into p from public.package_purchases where id=(p_data->>'purchase_id')::uuid for update;
 select coalesce(sum(cents),0) into paid from public.payments where purchase_id=p.id;
 if p.id is null or p.customer_id<>r.customer_id or p.lesson_type<>r.lesson_type or p.participants<>r.participants or r.duration<>60 or (r.package_id is not null and p.package_id<>r.package_id) or paid<p.cents or p.remaining<=(select count(*) from public.lessons where package_purchase_id=p.id and status='approved') then raise exception 'Package is unpaid, incompatible, or fully allocated';end if;price=0;
 elsif r.package_id is not null then raise exception 'Record prepaid package purchase and attach it first';end if;
 insert into public.lessons(request_id,customer_id,court_id,lesson_type,starts_at,ends_at,reserved_until,participants,adult_rackets,junior_rackets,cents,package_purchase_id) values(r.id,r.customer_id,(p_data->>'court_id')::uuid,r.lesson_type,start_at,start_at+make_interval(mins=>r.duration),start_at+make_interval(mins=>r.duration+s.buffer_minutes),r.participants,r.adult_rackets,r.junior_rackets,price,p.id) returning id into new_id;
 update public.booking_requests set status='approved' where id=r.id;
 elsif p_action='decline' then update public.booking_requests set status='declined' where id=(p_data->>'id')::uuid and status='pending';
 elsif p_action='flag' then update public.booking_requests set suspicious=(p_data->>'value')::boolean where id=(p_data->>'id')::uuid;
 elsif p_action in ('complete','cancel','weather','reschedule') then
 select * into l from public.lessons where id=(p_data->>'id')::uuid for update;
 if l.id is null or l.status not in ('approved','weather','canceled') or (p_action<>'reschedule' and l.status<>'approved') then raise exception 'Invalid lesson state';end if;
 if p_action='complete' then
 if l.ends_at>now() then raise exception 'Lesson has not ended';end if;
 if l.package_purchase_id is not null then
 update public.package_purchases set remaining=remaining-1 where id=l.package_purchase_id and remaining>0;
 if not found then raise exception 'Package balance exhausted';end if;
 insert into public.package_ledger(purchase_id,lesson_id,delta,reason,actor) values(l.package_purchase_id,l.id,-1,'Lesson completed',p_actor);end if;
 update public.lessons set status='completed' where id=l.id;
 elsif p_action='reschedule' then
 start_at=(p_data->>'local_time')::timestamp at time zone 'America/Los_Angeles';
 if l.package_purchase_id is not null then select * into p from public.package_purchases where id=l.package_purchase_id for update; if p.remaining<=(select count(*) from public.lessons where package_purchase_id=p.id and status='approved' and id<>l.id) then raise exception 'Package fully allocated';end if;end if;
 perform public.check_slot(start_at,(extract(epoch from l.ends_at-l.starts_at)/60)::int,coalesce((p_data->>'court_id')::uuid,l.court_id),l.adult_rackets,l.junior_rackets,l.id);
 update public.lessons set starts_at=start_at,ends_at=start_at+(l.ends_at-l.starts_at),reserved_until=start_at+(l.ends_at-l.starts_at)+make_interval(mins=>s.buffer_minutes),court_id=coalesce((p_data->>'court_id')::uuid,l.court_id),status='approved' where id=l.id;
 else update public.lessons set status=case when p_action='weather' then 'weather' else 'canceled' end where id=l.id;end if;
 elsif p_action='purchase' then
 perform public.assert_live();select * into pkg from public.packages
 where id=(p_data->>'package_id')::uuid and (
   enabled or exists (
     select 1 from public.booking_requests br
     where br.package_id=packages.id and br.status='pending'
       and br.customer_id=(p_data->>'customer_id')::uuid
       and br.participants=(p_data->>'participants')::int
   )
 );
 if pkg.id is null then raise exception 'Invalid package';end if;
 if (pkg.lesson_type='private' and (p_data->>'participants')::int<>1) or (pkg.lesson_type='group' and (p_data->>'participants')::int not between 2 and 4) then raise exception 'Invalid participants';end if;
 insert into public.package_purchases(customer_id,package_id,lesson_type,participants,total_lessons,remaining,cents) values((p_data->>'customer_id')::uuid,pkg.id,pkg.lesson_type,(p_data->>'participants')::int,pkg.lessons,pkg.lessons,pkg.cents*(p_data->>'participants')::int) returning id into new_id;
 elsif p_action='payment' then
 perform public.assert_live();
 if nullif(p_data->>'lesson_id','') is not null then select * into l from public.lessons where id=(p_data->>'lesson_id')::uuid for update;if l.id is null or l.package_purchase_id is not null then raise exception 'Pay the package instead';end if;new_id=l.customer_id;price=l.cents;select coalesce(sum(cents),0) into paid from public.payments where lesson_id=l.id;
 else select * into p from public.package_purchases where id=(p_data->>'purchase_id')::uuid for update;if p.id is null then raise exception 'Purchase not found';end if;new_id=p.customer_id;price=p.cents;select coalesce(sum(cents),0) into paid from public.payments where purchase_id=p.id;end if;
 delta=(p_data->>'cents')::int;if paid+delta<0 or paid+delta>price then raise exception 'Payment or refund exceeds balance';end if;
 insert into public.payments(customer_id,lesson_id,purchase_id,cents,method,idempotency_key,note) values(new_id,l.id,p.id,delta,p_data->>'method',(p_data->>'idempotency_key')::uuid,coalesce(p_data->>'note','')) returning id into new_id;
 elsif p_action='adjust_package' then
 select * into p from public.package_purchases where id=(p_data->>'id')::uuid for update;delta=(p_data->>'delta')::int;
 if length(trim(coalesce(p_data->>'reason','')))<5 or p.remaining+delta<(select count(*) from public.lessons where package_purchase_id=p.id and status='approved') then raise exception 'Reason required and reserved balances must be preserved';end if;
 update public.package_purchases set remaining=remaining+delta where id=p.id;
 insert into public.package_ledger(purchase_id,delta,reason,actor) values(p.id,delta,p_data->>'reason',p_actor);
 elsif p_action='block' then
 if (p_data->>'value')::boolean then insert into public.blocked_customers(customer_id,reason) values((p_data->>'id')::uuid,coalesce(p_data->>'reason','')) on conflict(customer_id) do update set reason=excluded.reason;else delete from public.blocked_customers where customer_id=(p_data->>'id')::uuid;end if;
 else raise exception 'Unknown action';end if;
 insert into public.audit_records(actor,event,record_id,details) values(p_actor,p_action,coalesce(new_id::text,p_data->>'id'),p_data);
 return jsonb_build_object('id',new_id,'ok',true);end $$;
