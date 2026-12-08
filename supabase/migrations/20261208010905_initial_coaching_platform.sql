-- All customer data is private. Only the server service role can use business RPCs.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table public.administrators(user_id uuid primary key references auth.users(id));
create table public.business_settings(id boolean primary key default true check(id), mode text not null default 'prelaunch' check(mode in ('prelaunch','live')), launch_checks jsonb not null default '{"court_permission":false,"licensing":false,"insurance_waiver":false,"age_requirements":false,"contact":false,"prices_records":false}', buffer_minutes int not null default 15 check(buffer_minutes between 0 and 120), max_daily_minutes int not null default 360 check(max_daily_minutes between 30 and 720), min_notice_hours int not null default 24 check(min_notice_hours between 1 and 720), max_advance_days int not null default 60 check(max_advance_days between 1 and 365), max_pending int not null default 3 check(max_pending between 1 and 10), content jsonb not null default '{}');
insert into public.business_settings(id) values(true);
create table public.courts(id uuid primary key default gen_random_uuid(),name text not null,address text not null default '',map_url text not null default '',approved boolean not null default false,enabled boolean not null default false,closed boolean not null default false,hours jsonb not null default '{}',season_start date,season_end date,instructions text not null default '');
insert into public.courts(name) values('Squalicum High School'),('Bellingham High School'),('Sehome High School');
create table public.pricing(id uuid primary key default gen_random_uuid(),lesson_type text not null check(lesson_type in ('private','group')),duration int not null check(duration in (30,45,60,90,120)),cents int not null check(cents>0),approved boolean not null default false,enabled boolean not null default false,unique(lesson_type,duration));
insert into public.pricing(lesson_type,duration,cents,approved,enabled) values('private',30,2500,false,false),('private',45,3500,false,false),('private',60,4000,true,true),('private',90,6000,false,false),('private',120,8000,false,false),('group',30,2000,false,false),('group',45,2500,false,false),('group',60,3000,true,true),('group',90,4500,false,false),('group',120,6000,false,false);
create table public.packages(id uuid primary key default gen_random_uuid(),lesson_type text not null check(lesson_type in ('private','group')),lessons int not null check(lessons>0),cents int not null check(cents>0),enabled boolean not null default true);
insert into public.packages(lesson_type,lessons,cents) values('private',3,11500),('private',5,18500),('private',10,36000),('group',3,8500),('group',5,14000),('group',10,27000);
create table public.equipment(id text primary key check(id in ('adult','junior')),quantity int not null check(quantity between 0 and 50));
insert into public.equipment values('adult',3),('junior',1);
create table public.availability(id uuid primary key default gen_random_uuid(),weekday int check(weekday between 0 and 6),override_date date,start_time time not null,end_time time not null,enabled boolean not null default true,check(start_time<end_time),check((weekday is null)<>(override_date is null)));
-- No default teaching hours: owner must set real availability.
create table public.blocked_dates(id uuid primary key default gen_random_uuid(),starts_at timestamptz not null,ends_at timestamptz not null,reason text not null default '',check(ends_at>starts_at));
create table public.customers(id uuid primary key references auth.users(id),email text not null,name text not null,phone text not null default '',notes text not null default '',referral text not null default '',additional_verification boolean not null default false,deposit_required boolean not null default false,created_at timestamptz not null default now());
create table public.blocked_customers(customer_id uuid primary key references public.customers(id),reason text not null default '');
create table public.interests(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id),message text not null,created_at timestamptz not null default now(),unique(customer_id));
create table public.booking_requests(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id),lesson_type text not null check(lesson_type in ('private','group')),duration int not null check(duration in (30,45,60,90,120)),participants int not null check(participants between 1 and 4),preferred_at timestamptz not null,court_id uuid references public.courts(id),package_id uuid references public.packages(id),adult_rackets int not null default 0 check(adult_rackets>=0),junior_rackets int not null default 0 check(junior_rackets>=0),details jsonb not null,status text not null default 'pending' check(status in ('pending','approved','declined')),suspicious boolean not null default false,created_at timestamptz not null default now(),check(adult_rackets+junior_rackets<=participants),check((lesson_type='private' and participants=1) or (lesson_type='group' and participants between 2 and 4)));
create unique index request_dedup on public.booking_requests(customer_id,preferred_at,lesson_type) where status in ('pending','approved');
create table public.recurring_schedules(id uuid primary key default gen_random_uuid(),request_id uuid not null unique references public.booking_requests(id),customer_id uuid not null references public.customers(id),description text not null,approved boolean not null default false);
create table public.package_purchases(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id),package_id uuid not null references public.packages(id),lesson_type text not null,participants int not null check(participants between 1 and 4),total_lessons int not null check(total_lessons>0),remaining int not null check(remaining>=0),cents int not null check(cents>0),created_at timestamptz not null default now(),check(remaining<=total_lessons));
create table public.lessons(id uuid primary key default gen_random_uuid(),request_id uuid unique references public.booking_requests(id),customer_id uuid not null references public.customers(id),court_id uuid not null references public.courts(id),lesson_type text not null check(lesson_type in ('private','group')),starts_at timestamptz not null,ends_at timestamptz not null,reserved_until timestamptz not null,participants int not null check(participants between 1 and 4),adult_rackets int not null check(adult_rackets>=0),junior_rackets int not null check(junior_rackets>=0),cents int not null check(cents>=0),package_purchase_id uuid references public.package_purchases(id),status text not null default 'approved' check(status in ('approved','completed','canceled','weather')),created_at timestamptz not null default now(),check(ends_at>starts_at),check(reserved_until>=ends_at),check(adult_rackets+junior_rackets<=participants),exclude using gist(tstzrange(starts_at,reserved_until,'[)') with &&) where(status in ('approved','completed')));
create table public.payments(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers(id),lesson_id uuid references public.lessons(id),purchase_id uuid references public.package_purchases(id),cents int not null check(cents<>0),method text not null check(method in ('cash','venmo')),idempotency_key uuid not null unique,note text not null default '',created_at timestamptz not null default now(),check((lesson_id is null)<>(purchase_id is null)));
create table public.package_ledger(id uuid primary key default gen_random_uuid(),purchase_id uuid not null references public.package_purchases(id),lesson_id uuid unique references public.lessons(id),delta int not null,reason text not null,actor uuid not null references public.administrators(user_id),created_at timestamptz not null default now());
create table public.reviews(id uuid primary key default gen_random_uuid(),customer_id uuid not null unique references public.customers(id),display_name text not null,body text not null,consent boolean not null default false,approved boolean not null default false);
create table public.audit_records(id bigint generated always as identity primary key,actor uuid,event text not null,record_id text,details jsonb not null default '{}',created_at timestamptz not null default now());
create table public.rate_limits(key text primary key,bucket timestamptz not null,hits int not null);
create table public.used_challenges(digest text primary key,created_at timestamptz not null default now());
create index on public.booking_requests(customer_id,status);
create index on public.lessons(customer_id);
create index on public.lessons(court_id);
create index on public.lessons(package_purchase_id);
create index on public.payments(customer_id);
create index on public.payments(lesson_id);
create index on public.payments(purchase_id);
create index on public.package_purchases(customer_id);
create index on public.package_ledger(purchase_id);
create index on public.recurring_schedules(customer_id);
-- RLS + no browser grants, even for authenticated customers/admins. API is the only write boundary.
do $$ declare t record; begin for t in select tablename from pg_tables where schemaname='public' and tablename=any(array['administrators','business_settings','courts','pricing','packages','equipment','availability','blocked_dates','customers','blocked_customers','interests','booking_requests','recurring_schedules','package_purchases','lessons','payments','package_ledger','reviews','audit_records','rate_limits','used_challenges']) loop execute format('alter table public.%I enable row level security',t.tablename);execute format('revoke all on public.%I from anon, authenticated',t.tablename);execute format('grant all on public.%I to service_role',t.tablename);end loop;end $$;
grant usage,select on sequence public.audit_records_id_seq to service_role;
create function public.consume_rate(p_key text,p_limit int) returns boolean language plpgsql set search_path='' as $$ declare n int; begin
 insert into public.rate_limits(key,bucket,hits) values(p_key,date_trunc('hour',now()),1) on conflict(key) do update set hits=case when public.rate_limits.bucket=date_trunc('hour',now()) then public.rate_limits.hits+1 else 1 end,bucket=date_trunc('hour',now()) returning hits into n;
 delete from public.rate_limits where bucket<now()-interval '2 days';delete from public.used_challenges where created_at<now()-interval '1 day';return n<=p_limit;end $$;
create function public.assert_admin(p_actor uuid) returns void language plpgsql set search_path='' as $$ begin if not exists(select 1 from public.administrators where user_id=p_actor) then raise exception 'Administrator access required';end if;end $$;
create function public.assert_live() returns void language plpgsql set search_path='' as $$ declare s public.business_settings;begin select * into s from public.business_settings where id; if s.mode<>'live' or not(s.launch_checks @> '{"court_permission":true,"licensing":true,"insurance_waiver":true,"age_requirements":true,"contact":true,"prices_records":true}') then raise exception 'Business is in prelaunch';end if;end $$;
create function public.submit_request(p_user uuid,p_data jsonb,p_interest boolean default false) returns uuid language plpgsql set search_path='' as $$
 declare email_address text; result uuid; s public.business_settings; preferred timestamptz;begin
 perform pg_advisory_xact_lock(hashtext(p_user::text));
 select email into email_address from auth.users where id=p_user and email_confirmed_at is not null;
 if email_address is null then raise exception 'Verified email required';end if;
 if exists(select 1 from public.blocked_customers where customer_id=p_user) then raise exception 'Request cannot be accepted';end if;
 if coalesce((p_data->>'guardian')::boolean,false)=false or length(coalesce(p_data->>'name','')) not between 2 and 100 then raise exception 'Adult or guardian details required';end if;
 insert into public.customers(id,email,name,phone,referral) values(p_user,email_address,p_data->>'name',coalesce(p_data->>'phone',''),coalesce(p_data->>'referral','')) on conflict(id) do update set name=excluded.name,phone=excluded.phone;
 if p_interest then insert into public.interests(customer_id,message) values(p_user,coalesce(p_data->>'message','')) on conflict(customer_id) do update set message=excluded.message returning id into result;return result;end if;
 perform public.assert_live(); select * into s from public.business_settings where id;
 if (select count(*) from public.booking_requests where customer_id=p_user and status='pending')>=s.max_pending then raise exception 'Pending request limit reached';end if;
 preferred=(p_data->>'preferred_local')::timestamp at time zone 'America/Los_Angeles';
 if to_char(preferred at time zone 'America/Los_Angeles','YYYY-MM-DD"T"HH24:MI')<>p_data->>'preferred_local' then raise exception 'Invalid local time';end if;
 if preferred<now()+make_interval(hours=>s.min_notice_hours) or preferred>now()+make_interval(days=>s.max_advance_days) then raise exception 'Date is outside the booking window';end if;
 if not exists(select 1 from public.pricing where lesson_type=p_data->>'lesson_type' and duration=(p_data->>'duration')::int and enabled and approved) then raise exception 'Lesson option is unavailable';end if;
 if nullif(p_data->>'package_id','') is not null and not exists(select 1 from public.packages where id=(p_data->>'package_id')::uuid and enabled and lesson_type=p_data->>'lesson_type' and (p_data->>'duration')::int=60) then raise exception 'Package is unavailable';end if;
 if nullif(p_data->>'court_id','') is not null and not exists(select 1 from public.courts where id=(p_data->>'court_id')::uuid and approved and enabled and not closed) then raise exception 'Court is unavailable';end if;
 insert into public.booking_requests(customer_id,lesson_type,duration,participants,preferred_at,court_id,package_id,adult_rackets,junior_rackets,details) values(p_user,p_data->>'lesson_type',(p_data->>'duration')::int,(p_data->>'participants')::int,preferred,(p_data->>'court_id')::uuid,(p_data->>'package_id')::uuid,(p_data->>'adult_rackets')::int,(p_data->>'junior_rackets')::int,p_data - 'name' - 'phone') returning id into result;
 if p_data->>'recurrence'<>'One time' then insert into public.recurring_schedules(request_id,customer_id,description) values(result,p_user,(p_data->>'recurrence')||': '||(p_data->>'recurrence_notes'));end if;
 return result;end $$;
-- Single-coach schedule is serialized. The exclusion constraint is a second independent overlap safeguard.
create function public.check_slot(p_start timestamptz,p_duration int,p_court uuid,p_adult int,p_junior int,p_exclude uuid default null) returns void language plpgsql set search_path='' as $$
 declare s public.business_settings;c public.courts;local_start timestamp;local_end timestamp;finish timestamptz;h jsonb;begin
 perform pg_advisory_xact_lock(748291);perform public.assert_live();select * into s from public.business_settings where id;select * into c from public.courts where id=p_court;
 if c.id is null or not c.approved or not c.enabled or c.closed then raise exception 'Court is not approved and available';end if;
 finish=p_start+make_interval(mins=>p_duration);local_start=p_start at time zone 'America/Los_Angeles';local_end=finish at time zone 'America/Los_Angeles';
 if p_start<now()+make_interval(hours=>s.min_notice_hours) or p_start>now()+make_interval(days=>s.max_advance_days) then raise exception 'Outside booking window';end if;
 if local_start::date<>local_end::date then raise exception 'Lessons must end on the same day';end if;
 if (c.season_start is not null and local_start::date<c.season_start) or (c.season_end is not null and local_start::date>c.season_end) then raise exception 'Court is out of season';end if;
 h=c.hours->(extract(dow from local_start)::int)::text;
 if h is null or local_start::time<(h->>0)::time or local_end::time>(h->>1)::time then raise exception 'Outside approved court hours';end if;
 if exists(select 1 from public.availability where override_date=local_start::date) then
  if not exists(select 1 from public.availability where override_date=local_start::date and enabled and start_time<=local_start::time and end_time>=local_end::time) then raise exception 'Outside date-specific availability';end if;
 elsif not exists(select 1 from public.availability where weekday=extract(dow from local_start) and enabled and start_time<=local_start::time and end_time>=local_end::time) then raise exception 'Outside weekly availability';end if;
 if exists(select 1 from public.blocked_dates where tstzrange(starts_at,ends_at,'[)') && tstzrange(p_start,finish+make_interval(mins=>s.buffer_minutes),'[)')) then raise exception 'Time is blocked';end if;
 if exists(select 1 from public.lessons where id is distinct from p_exclude and status in ('approved','completed') and tstzrange(starts_at,reserved_until,'[)') && tstzrange(p_start,finish+make_interval(mins=>s.buffer_minutes),'[)')) then raise exception 'Appointment overlaps';end if;
 if coalesce((select sum(extract(epoch from ends_at-starts_at)/60) from public.lessons where id is distinct from p_exclude and status in ('approved','completed') and (starts_at at time zone 'America/Los_Angeles')::date=local_start::date),0)+p_duration>s.max_daily_minutes then raise exception 'Daily teaching limit exceeded';end if;
 if p_adult>(select quantity from public.equipment where id='adult') or p_junior>(select quantity from public.equipment where id='junior') then raise exception 'Insufficient racket inventory';end if;end $$;
create function public.admin_action(p_actor uuid,p_action text,p_data jsonb) returns jsonb language plpgsql set search_path='' as $$
 declare r public.booking_requests;l public.lessons;s public.business_settings;p public.package_purchases;pkg public.packages;c public.customers;new_id uuid;start_at timestamptz;price int;paid int;delta int;begin
 perform public.assert_admin(p_actor);perform pg_advisory_xact_lock(748291);select * into s from public.business_settings where id;
 if p_action='approve' then
 select * into r from public.booking_requests where id=(p_data->>'id')::uuid for update;
 if r.id is null or r.status<>'pending' then raise exception 'Request is no longer pending';end if;
 select * into c from public.customers where id=r.customer_id;
 if exists(select 1 from public.blocked_customers where customer_id=c.id) or c.additional_verification then raise exception 'Resolve customer verification or block before approval';end if;
 start_at=coalesce(nullif(p_data->>'local_time','')::timestamp at time zone 'America/Los_Angeles',r.preferred_at);
 perform public.check_slot(start_at,r.duration,(p_data->>'court_id')::uuid,r.adult_rackets,r.junior_rackets);
 select cents*r.participants into price from public.pricing where lesson_type=r.lesson_type and duration=r.duration and approved and enabled;
 if price is null then raise exception 'Price is unavailable';end if;
 if nullif(p_data->>'purchase_id','') is not null then
 select * into p from public.package_purchases where id=(p_data->>'purchase_id')::uuid for update;
 select coalesce(sum(cents),0) into paid from public.payments where purchase_id=p.id;
 if p.id is null or p.customer_id<>r.customer_id or p.lesson_type<>r.lesson_type or p.participants<>r.participants or r.duration<>60 or paid<p.cents or p.remaining<=(select count(*) from public.lessons where package_purchase_id=p.id and status='approved') then raise exception 'Package is unpaid, incompatible, or fully allocated';end if;price=0;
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
 perform public.assert_live();select * into pkg from public.packages where id=(p_data->>'package_id')::uuid and enabled;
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
-- All RPCs are service-only and use invoker rights, never public SECURITY DEFINER bypasses.
revoke execute on function public.consume_rate(text,int),public.assert_admin(uuid),public.assert_live(),public.submit_request(uuid,jsonb,boolean),public.check_slot(timestamptz,int,uuid,int,int,uuid),public.admin_action(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.consume_rate(text,int),public.assert_admin(uuid),public.assert_live(),public.submit_request(uuid,jsonb,boolean),public.check_slot(timestamptz,int,uuid,int,int,uuid),public.admin_action(uuid,text,jsonb) to service_role;
revoke all on sequence public.audit_records_id_seq from anon,authenticated;
-- Settings changes and their audit entries commit together.
create function public.admin_save(p_actor uuid,p_table text,p_row jsonb) returns jsonb language plpgsql set search_path='' as $$
 declare allowed text[];cols text='';vals text='';updates text='';k text;record_id text;result jsonb;begin
 perform public.assert_admin(p_actor);perform pg_advisory_xact_lock(748291);
 allowed=case p_table
 when 'business_settings' then array['id','mode','launch_checks','buffer_minutes','max_daily_minutes','min_notice_hours','max_advance_days','max_pending','content']
 when 'courts' then array['id','name','address','map_url','approved','enabled','closed','hours','season_start','season_end','instructions']
 when 'pricing' then array['id','lesson_type','duration','cents','approved','enabled']
 when 'packages' then array['id','lesson_type','lessons','cents','enabled']
 when 'equipment' then array['id','quantity']
 when 'availability' then array['id','weekday','override_date','start_time','end_time','enabled']
 when 'blocked_dates' then array['id','starts_at','ends_at','reason']
 when 'customers' then array['id','notes','additional_verification','deposit_required']
 when 'reviews' then array['id','approved']
 when 'recurring_schedules' then array['id','approved','description'] else null end;
 if allowed is null then raise exception 'Table is not editable';end if;
 if p_table='equipment' and (p_row->>'quantity')::int < coalesce((select max(case when p_row->>'id'='adult' then adult_rackets else junior_rackets end) from public.lessons where status='approved' and ends_at>now()),0) then raise exception 'Inventory is needed for an approved lesson; resolve that appointment first';end if;
 if p_table='business_settings' then
 p_row=p_row||'{"id":true}';
 if p_row->>'mode'='live' and not coalesce((p_row->'launch_checks') @> '{"court_permission":true,"licensing":true,"insurance_waiver":true,"age_requirements":true,"contact":true,"prices_records":true}',false) then raise exception 'Every launch requirement must be confirmed';end if;
 end if;
 for k in select jsonb_object_keys(p_row) loop
 if not k=any(allowed) then raise exception 'Field is not editable';end if;
 cols=cols||format('%I,',k);vals=vals||format('(jsonb_populate_record(null::public.%I,$1)).%I,',p_table,k);
 if k<>'id' then updates=updates||format('%I=excluded.%I,',k,k);end if;
 end loop;
 -- Existing rows are updated directly, so absent NOT NULL fields need not be supplied.
 if p_row ? 'id' and p_table not in ('business_settings') then
 execute format('select id::text from public.%I where id::text=$1',p_table) into record_id using p_row->>'id';
 end if;
 if record_id is not null then
 updates='';for k in select jsonb_object_keys(p_row) loop if k<>'id' then updates=updates||format('%I=(jsonb_populate_record(null::public.%I,$1)).%I,',k,p_table,k);end if;end loop;
 execute format('update public.%I set %s where id::text=$2 returning to_jsonb(%I.*)',p_table,rtrim(updates,','),p_table) into result using p_row,record_id;
 else
 execute format('insert into public.%I (%s) select %s on conflict(id) do update set %s returning to_jsonb(%I.*)',p_table,rtrim(cols,','),rtrim(vals,','),rtrim(updates,','),p_table) into result using p_row;
 end if;
 insert into public.audit_records(actor,event,record_id,details) values(p_actor,'settings:'||p_table,result->>'id',p_row);
 return result;end $$;
revoke execute on function public.admin_save(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_save(uuid,text,jsonb) to service_role;

create function public.manual_booking(p_actor uuid,p_customer uuid,p_request jsonb,p_court uuid,p_purchase uuid default null) returns jsonb language plpgsql set search_path='' as $$ declare request_id uuid;begin
 perform public.assert_admin(p_actor);
 request_id=public.submit_request(p_customer,p_request,false);
 return public.admin_action(p_actor,'approve',jsonb_build_object('id',request_id,'court_id',p_court,'purchase_id',p_purchase));
end $$;
revoke execute on function public.manual_booking(uuid,uuid,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.manual_booking(uuid,uuid,jsonb,uuid,uuid) to service_role;

