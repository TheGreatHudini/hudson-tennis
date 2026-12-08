import { test, expect } from "@playwright/test";
const customer = "20000000-0000-4000-8000-000000000001",
  court = "30000000-0000-4000-8000-000000000001",
  request = "40000000-0000-4000-8000-000000000001";
const pricing = [
  { id: "p", lesson_type: "private", duration: 60, cents: 4000 },
  { id: "g", lesson_type: "group", duration: 60, cents: 3000 },
];
const calls: { action: string; payload: Record<string, unknown> }[] = [];
test.beforeEach(async ({ page }) => {
  calls.length = 0;
  await page.addInitScript(
    ({ customer }) => {
      const enc = (x: unknown) => btoa(JSON.stringify(x)).replaceAll("=", "");
      const token =
        enc({ alg: "HS256", typ: "JWT" }) +
        "." +
        enc({
          sub: customer,
          exp: Math.floor(Date.now() / 1000) + 3600,
          role: "authenticated",
        }) +
        ".test";
      localStorage.setItem(
        "sb-test-auth-token",
        JSON.stringify({
          access_token: token,
          refresh_token: "test-refresh",
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: {
            id: customer,
            email: "parent@example.test",
            email_confirmed_at: "2026-01-01",
            aud: "authenticated",
            role: "authenticated",
            app_metadata: {},
            user_metadata: {},
            created_at: "2026-01-01",
          },
        }),
      );
    },
    { customer },
  );
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'window.turnstile={render:function(el,o){queueMicrotask(()=>o.callback("test-challenge"));return "test-id"},remove:function(){},reset:function(){}};',
    }),
  );
  await page.route("https://test.supabase.co/**", (route) =>
    route.fulfill({
      json: {
        id: customer,
        email: "parent@example.test",
        email_confirmed_at: "2026-01-01",
        app_metadata: {},
        user_metadata: {},
      },
    }),
  );
  const data = {
    business_settings: [
      {
        id: true,
        mode: "live",
        launch_checks: {
          court_permission: true,
          licensing: true,
          insurance_waiver: true,
          age_requirements: true,
          contact: true,
          prices_records: true,
        },
        buffer_minutes: 15,
        max_daily_minutes: 360,
        min_notice_hours: 24,
        max_advance_days: 60,
        max_pending: 3,
        content: {},
      },
    ],
    courts: [
      {
        id: court,
        name: "Test approved court",
        approved: true,
        enabled: true,
        closed: false,
        hours: { "1": ["09:00", "17:00"] },
        instructions: "",
      },
    ],
    pricing,
    packages: [],
    equipment: [
      { id: "adult", quantity: 3 },
      { id: "junior", quantity: 1 },
    ],
    availability: [],
    blocked_dates: [],
    customers: [
      {
        id: customer,
        email: "parent@example.test",
        name: "Test Parent",
        phone: "",
        notes: "",
        referral: "Friend",
        additional_verification: false,
        deposit_required: false,
      },
    ],
    booking_requests: [
      {
        id: request,
        customer_id: customer,
        lesson_type: "private",
        duration: 60,
        participants: 1,
        preferred_at: "2027-01-04T18:00:00Z",
        adult_rackets: 1,
        junior_rackets: 0,
        status: "pending",
        suspicious: false,
        details: { level: "Beginner", goals: "Serve", recurrence: "One time" },
      },
    ],
    lessons: [],
    package_purchases: [],
    payments: [],
    package_ledger: [],
    interests: [],
    reviews: [],
    blocked_customers: [],
    recurring_schedules: [],
    audit_records: [],
  };
  await page.route("**/api/coach", async (route) => {
    const body = route.request().postDataJSON();
    calls.push(body);
    if (body.action === "catalog")
      return route.fulfill({
        json: {
          mode: "live",
          pricing,
          courts: data.courts,
          packages: [],
          reviews: [],
        },
      });
    if (body.action === "dashboard") return route.fulfill({ json: data });
    if (body.action === "approve") data.booking_requests[0].status = "approved";
    return route.fulfill({ json: { ok: true, status: "pending" } });
  });
});
test("authenticated parent submits live request with pending confirmation", async ({
  page,
}) => {
  await page.goto("/book");
  await page.getByLabel("Adult / guardian name").fill("Test Parent");
  await page
    .getByLabel("Preferred date and time (Pacific)")
    .fill("2027-01-04T10:00");
  await page.getByLabel("I am an adult participant").check();
  await page.getByRole("button", { name: "Submit lesson request" }).click();
  await expect(
    page.getByText("Your request is pending Hudson’s approval.", {
      exact: false,
    }),
  ).toBeVisible();
  const sent = calls.find((c) => c.action === "request");
  expect(sent?.payload.name).toBe("Test Parent");
  expect(sent?.payload.participants).toBe(1);
  expect(sent?.payload).not.toHaveProperty("cents");
});
test("all dashboard tabs render and requests approve", async ({
  page,
}, info) => {
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Your court. Your business." }),
  ).toBeVisible();
  for (const tab of [
    "Calendar",
    "Customers",
    "Packages",
    "Revenue",
    "Weather",
    "Reviews",
    "Settings",
    "Referrals",
    "Overview",
  ]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.screenshot({
    path: `docs/dashboard-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Requests", exact: true }).click();
  await page.getByLabel("Approved court").selectOption(court);
  await page.getByRole("button", { name: "Approve appointment" }).click();
  await expect(page.getByText("1 approved · 0 declined")).toBeVisible();
  expect(calls.find((c) => c.action === "approve")?.payload).toMatchObject({
    id: request,
    court_id: court,
  });
});
test("customer security preferences save only editable fields", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await page.locator("summary").filter({ hasText: "Test Parent" }).click();
  await page.getByLabel("additional verification").check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  expect(calls.find((c) => c.action === "save")?.payload.table).toBe(
    "customers",
  );
});

test("court schedule editor saves weekday times without JSON", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Manage", exact: true })
    .selectOption("courts");
  await page.getByLabel("Monday opening time", { exact: true }).fill("10:30");
  await page.getByRole("checkbox", { name: "Tuesday", exact: true }).check();
  await page.getByLabel("Tuesday closing time", { exact: true }).fill("16:00");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  const row = calls.find((c) => c.action === "save")?.payload.row as Record<
    string,
    unknown
  >;
  expect(row.hours).toMatchObject({
    "1": ["10:30", "17:00"],
    "2": ["09:00", "16:00"],
  });
});
test("business editor saves launch choices and public content", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Booking status", exact: true })
    .selectOption("prelaunch");
  await page
    .getByLabel("Business contact information confirmed", { exact: true })
    .uncheck();
  await page
    .getByLabel("Biography", { exact: true })
    .fill("Coaching with a plan.");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  const row = calls.find((c) => c.action === "save")?.payload.row as Record<
    string,
    unknown
  >;
  expect(row.mode).toBe("prelaunch");
  expect(row.launch_checks).toMatchObject({ contact: false });
  expect(row.content).toMatchObject({ biography: "Coaching with a plan." });
});

test("booking blocks dates outside the window and retains fields after a server rejection", async ({
  page,
}) => {
  let submitted = 0;
  await page.route("**/api/coach", async (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "catalog")
      return route.fulfill({
        json: {
          mode: "live",
          pricing,
          courts: [],
          packages: [],
          booking_window: {
            min_notice_hours: 24,
            max_advance_days: 60,
            earliest_local: "2027-01-02T10:00",
            latest_local: "2027-03-01T10:00",
          },
        },
      });
    if (body.action === "request") {
      submitted++;
      return route.fulfill({
        status: 400,
        json: {
          error:
            "You already have a pending or approved request for this lesson type at that time. Choose a different time.",
        },
      });
    }
    return route.fallback();
  });
  await page.goto("/book");
  await page.getByLabel("Adult / guardian name").fill("Test Parent");
  await page.getByLabel("I am an adult participant").check();
  const date = page.getByLabel("Preferred date and time (Pacific)");
  await date.fill("2027-01-01T10:00");
  await page.getByRole("button", { name: "Submit lesson request" }).click();
  expect(submitted).toBe(0);
  expect(
    await date.evaluate(
      (input: HTMLInputElement) => input.validity.rangeUnderflow,
    ),
  ).toBe(true);
  await date.fill("2027-01-04T10:00");
  await page.getByRole("button", { name: "Submit lesson request" }).click();
  await expect(page.getByRole("alert")).toContainText("already have");
  await expect(page.getByLabel("Adult / guardian name")).toHaveValue(
    "Test Parent",
  );
  await expect(date).toHaveValue("2027-01-04T10:00");
});
