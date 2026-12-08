import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);grant usage on schema auth to service_role;grant select on auth.users to service_role;`,
);
const files = await readdir("supabase/migrations");
for (const f of files.filter((f) => f.endsWith(".sql")).sort())
  await db.exec(await readFile("supabase/migrations/" + f, "utf8"));
console.log("PASS: migration applies to PostgreSQL");
const admin = "10000000-0000-4000-8000-000000000001",
  customer = "20000000-0000-4000-8000-000000000001",
  other = "20000000-0000-4000-8000-000000000002";
await db.query(
  `insert into auth.users values($1,'admin@example.test',now()),($2,'parent@example.test',now()),($3,'other@example.test',now());`,
  [admin, customer, other],
);
await db.query("insert into public.administrators values($1)", [admin]);
let count = 0;
async function test(name, fn) {
  await fn();
  console.log("PASS:", name);
  count++;
}
async function rejects(sql, args = []) {
  await assert.rejects(() => db.query(sql, args));
}
const rpc = (action, data) =>
  db.query("select public.admin_action($1,$2,$3::jsonb) result", [
    admin,
    action,
    JSON.stringify(data),
  ]);
const req = {
  name: "Test parent",
  phone: "",
  lesson_type: "private",
  duration: 60,
  participants: 1,
  preferred_local: "",
  court_id: null,
  package_id: null,
  adult_rackets: 1,
  junior_rackets: 0,
  level: "Beginner",
  goals: "Serve practice",
  recurrence: "One time",
  recurrence_notes: "",
  referral: "",
  guardian: true,
};
const tomorrow = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
req.preferred_local = tomorrow + "T10:00";
const submit = async (user = customer, data = req) =>
  (
    await db.query("select public.submit_request($1,$2::jsonb) id", [
      user,
      JSON.stringify(data),
    ])
  ).rows[0].id;
await test("prelaunch rejects paid requests", () =>
  assert.rejects(() => submit()));
await test("prelaunch permits verified interest", () =>
  db.query("select public.submit_request($1,$2::jsonb,true)", [
    customer,
    JSON.stringify({ ...req, message: "Interested" }),
  ]));
await db.exec(
  `update public.business_settings set mode='live',launch_checks='{"court_permission":true,"licensing":true,"insurance_waiver":true,"age_requirements":true,"contact":true,"prices_records":true}';update public.courts set approved=true,enabled=true,hours='{"0":["08:00","18:00"],"1":["08:00","18:00"],"2":["08:00","18:00"],"3":["08:00","18:00"],"4":["08:00","18:00"],"5":["08:00","18:00"],"6":["08:00","18:00"]}';insert into public.availability(weekday,start_time,end_time) select n,'08:00'::time,'18:00'::time from generate_series(0,6) n;`,
);
const court = (await db.query("select id from public.courts limit 1")).rows[0]
  .id;
let first, second, lesson;
await test("verified booking request creates pending record", async () => {
  first = await submit();
  assert.equal(
    (
      await db.query("select status from public.booking_requests where id=$1", [
        first,
      ])
    ).rows[0].status,
    "pending",
  );
});
await test("duplicate request prevented", () => assert.rejects(() => submit()));
await test("pending requests do not reserve time", async () => {
  second = await submit(other);
  assert.equal(
    (await db.query("select count(*)::int n from public.lessons")).rows[0].n,
    0,
  );
});
await test("non-administrator cannot approve", () =>
  rejects("select public.admin_action($1,$2,$3)", [
    other,
    "approve",
    JSON.stringify({ id: first, court_id: court }),
  ]));
await test("unapproved court cannot be booked", async () => {
  await db.query("update public.courts set approved=false where id=$1", [
    court,
  ]);
  await assert.rejects(() => rpc("approve", { id: first, court_id: court }));
  await db.query("update public.courts set approved=true where id=$1", [court]);
});
await test("equipment inventory checked atomically on approval", async () => {
  await db.exec("update public.equipment set quantity=0 where id='adult'");
  await assert.rejects(() => rpc("approve", { id: first, court_id: court }));
  await db.exec("update public.equipment set quantity=3 where id='adult'");
});
await test("approval reserves the time", async () => {
  lesson = (await rpc("approve", { id: first, court_id: court })).rows[0].result
    .id;
  assert.ok(lesson);
});
await test("overlapping approval rejected", () =>
  assert.rejects(() => rpc("approve", { id: second, court_id: court })));
await test("duplicate approval rejected", () =>
  assert.rejects(() => rpc("approve", { id: first, court_id: court })));
await test("buffer prevents back-to-back overlap", () =>
  assert.rejects(() =>
    rpc("approve", {
      id: second,
      court_id: court,
      local_time: tomorrow + "T11:00",
    }),
  ));
await test("outside weekly hours rejected", () =>
  assert.rejects(() =>
    rpc("approve", {
      id: second,
      court_id: court,
      local_time: tomorrow + "T20:00",
    }),
  ));
await test("database exclusion rejects overlapping direct inserts", () =>
  rejects(
    `insert into public.lessons(customer_id,court_id,lesson_type,starts_at,ends_at,reserved_until,participants,adult_rackets,junior_rackets,cents) select customer_id,court_id,lesson_type,starts_at,ends_at,reserved_until,participants,adult_rackets,junior_rackets,cents from public.lessons where id=$1`,
    [lesson],
  ));
await test("payment ledger tracks partial and full payment", async () => {
  await rpc("payment", {
    lesson_id: lesson,
    cents: 1000,
    method: "cash",
    idempotency_key: crypto.randomUUID(),
  });
  await rpc("payment", {
    lesson_id: lesson,
    cents: 3000,
    method: "cash",
    idempotency_key: crypto.randomUUID(),
  });
  assert.equal(
    (
      await db.query(
        "select sum(cents)::int total from public.payments where lesson_id=$1",
        [lesson],
      )
    ).rows[0].total,
    4000,
  );
});
await test("overpayment and excessive refund rejected", async () => {
  await assert.rejects(() =>
    rpc("payment", {
      lesson_id: lesson,
      cents: 1,
      method: "cash",
      idempotency_key: crypto.randomUUID(),
    }),
  );
  await assert.rejects(() =>
    rpc("payment", {
      lesson_id: lesson,
      cents: -4001,
      method: "cash",
      idempotency_key: crypto.randomUUID(),
    }),
  );
});
await test("duplicate payment key rejected", async () => {
  const key = crypto.randomUUID();
  await rpc("payment", {
    lesson_id: lesson,
    cents: -500,
    method: "cash",
    idempotency_key: key,
  });
  await assert.rejects(() =>
    rpc("payment", {
      lesson_id: lesson,
      cents: -500,
      method: "cash",
      idempotency_key: key,
    }),
  );
});
await test("rate limits enforced server-side", async () => {
  for (let i = 0; i < 3; i++)
    assert.equal(
      (await db.query("select public.consume_rate($1,3) allowed", ["test"]))
        .rows[0].allowed,
      true,
    );
  assert.equal(
    (await db.query("select public.consume_rate($1,3) allowed", ["test"]))
      .rows[0].allowed,
    false,
  );
});
await test("anonymous direct table access denied", async () => {
  await db.exec("set role anon");
  await rejects("select * from public.customers");
  await rejects("select public.consume_rate('bypass',99)");
  await db.exec("reset role");
});
await test("authenticated customer direct access and RPC denied", async () => {
  await db.exec("set role authenticated");
  await rejects("select * from public.lessons");
  await rejects("insert into public.administrators values($1)", [other]);
  await rejects("select public.admin_action($1,$2,$3)", [
    admin,
    "cancel",
    JSON.stringify({ id: lesson }),
  ]);
  await db.exec("reset role");
});
await test("all business tables have RLS", async () => {
  const r = await db.query(
    "select relname from pg_class join pg_namespace n on n.oid=relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity",
  );
  assert.equal(r.rows.length, 0);
});
await test("weather cancellation frees time without charging package", async () => {
  await rpc("weather", { id: lesson });
  assert.equal(
    (await db.query("select status from public.lessons where id=$1", [lesson]))
      .rows[0].status,
    "weather",
  );
  await rpc("approve", { id: second, court_id: court });
});
const pkg = (
  await db.query(
    "select id from public.packages where lesson_type='private' and lessons=3",
  )
).rows[0].id;
let purchase;
await test("package purchase uses server price and balance", async () => {
  purchase = (
    await rpc("purchase", {
      customer_id: customer,
      package_id: pkg,
      participants: 1,
    })
  ).rows[0].result.id;
  const r = (
    await db.query("select * from public.package_purchases where id=$1", [
      purchase,
    ])
  ).rows[0];
  assert.equal(r.remaining, 3);
  assert.equal(r.cents, 11500);
});
const third = await submit(customer, {
  ...req,
  preferred_local: tomorrow + "T13:00",
  package_id: pkg,
});
await test("unpaid packages cannot reserve lessons", () =>
  assert.rejects(() =>
    rpc("approve", { id: third, court_id: court, purchase_id: purchase }),
  ));
let packageLesson;
await test("paid package attaches to lesson", async () => {
  await rpc("payment", {
    purchase_id: purchase,
    cents: 11500,
    method: "cash",
    idempotency_key: crypto.randomUUID(),
  });
  packageLesson = (
    await rpc("approve", { id: third, court_id: court, purchase_id: purchase })
  ).rows[0].result.id;
});
await test("weather preserves package balance", async () => {
  await rpc("weather", { id: packageLesson });
  assert.equal(
    (
      await db.query(
        "select remaining from public.package_purchases where id=$1",
        [purchase],
      )
    ).rows[0].remaining,
    3,
  );
});
await test("package corrections are audited and bounded", async () => {
  await rpc("adjust_package", {
    id: purchase,
    delta: -1,
    reason: "Test correction",
  });
  await assert.rejects(() =>
    rpc("adjust_package", {
      id: purchase,
      delta: 2,
      reason: "Too many credits",
    }),
  );
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from public.package_ledger where purchase_id=$1",
        [purchase],
      )
    ).rows[0].n,
    1,
  );
});
await test("completed lessons deduct exactly once", async () => {
  await db.query(
    "update public.lessons set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour',reserved_until=now()-interval '45 minutes',status='approved' where id=$1",
    [packageLesson],
  );
  await rpc("complete", { id: packageLesson });
  await assert.rejects(() => rpc("complete", { id: packageLesson }));
  assert.equal(
    (
      await db.query(
        "select remaining from public.package_purchases where id=$1",
        [purchase],
      )
    ).rows[0].remaining,
    1,
  );
});
await test("blocked customers cannot submit", async () => {
  await rpc("block", { id: customer, value: true });
  await assert.rejects(() =>
    submit(customer, { ...req, preferred_local: tomorrow + "T16:00" }),
  );
});
await test('settings updates and audits commit atomically',async()=>{const r=await db.query('select public.admin_save($1,$2,$3::jsonb)',[admin,'equipment',JSON.stringify({id:'adult',quantity:2})]);assert.ok(r.rows.length);assert.equal((await db.query("select quantity from public.equipment where id='adult'")).rows[0].quantity,2);await assert.rejects(()=>db.query('select public.admin_save($1,$2,$3::jsonb)',[admin,'customers',JSON.stringify({id:customer,email:'attacker@example.test'})]));});
await test('launch settings reject unchecked live mode',()=>assert.rejects(()=>db.query('select public.admin_save($1,$2,$3::jsonb)',[admin,'business_settings',JSON.stringify({id:true,mode:'live',launch_checks:{}})])));
await test('customer notes editable without overwriting contact fields',async()=>{await db.query('select public.admin_save($1,$2,$3::jsonb)',[admin,'customers',JSON.stringify({id:customer,notes:'Private test note',additional_verification:true})]);assert.equal((await db.query('select email from public.customers where id=$1',[customer])).rows[0].email,'parent@example.test')});
await test('manual booking uses same transaction and approval constraints',async()=>{const result=await db.query('select public.manual_booking($1,$2,$3::jsonb,$4,null)',[admin,other,JSON.stringify({...req,preferred_local:tomorrow+'T15:00'}),court]);assert.ok(result.rows[0].manual_booking.id);const before=(await db.query('select count(*)::int n from public.booking_requests')).rows[0].n;await assert.rejects(()=>db.query('select public.manual_booking($1,$2,$3::jsonb,$4,null)',[admin,other,JSON.stringify({...req,preferred_local:tomorrow+'T15:30'}),court]));assert.equal((await db.query('select count(*)::int n from public.booking_requests')).rows[0].n,before)});
await test('blocked dates prevent approval',async()=>{await db.query("insert into public.blocked_dates(starts_at,ends_at,reason) values(($1::timestamp at time zone 'America/Los_Angeles'),($2::timestamp at time zone 'America/Los_Angeles'),'Test vacation')",[tomorrow+'T16:00',tomorrow+'T18:00']);await assert.rejects(()=>db.query('select public.manual_booking($1,$2,$3::jsonb,$4,null)',[admin,other,JSON.stringify({...req,preferred_local:tomorrow+'T16:30'}),court]))});
await test('pending customer limit enforced',async()=>{await db.exec('update public.business_settings set max_pending=1');await submit(other,{...req,preferred_local:tomorrow+'T12:30'});await assert.rejects(()=>submit(other,{...req,preferred_local:tomorrow+'T14:30'}))});
await test('service role can execute but authenticated cannot call settings RPC',async()=>{await db.exec('set role service_role');await db.query('select public.assert_admin($1)',[admin]);await db.exec('reset role;set role authenticated');await rejects('select public.admin_save($1,$2,$3)',[admin,'equipment',JSON.stringify({id:'adult',quantity:99})]);await db.exec('reset role')});
console.log(`${count} database checks passed.`);
await db.close();

