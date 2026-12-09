import { test, expect } from "@playwright/test";
const customer = "20000000-0000-4000-8000-000000000001",
  court = "30000000-0000-4000-8000-000000000001",
  request = "40000000-0000-4000-8000-000000000001";
const pricing = [
  { id: "p", lesson_type: "private", duration: 60, cents: 3000 },
  { id: "g", lesson_type: "group", duration: 60, cents: 2500 },
  { id: "g90", lesson_type: "group", duration: 90, cents: 3750 },
  { id: "play", lesson_type: "play", duration: 60, cents: 3000 },
  { id: "play90", lesson_type: "play", duration: 90, cents: 4500 },
];
let testDashboard: Record<string, any>;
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
      if (!localStorage.getItem("sb-test-auth-token"))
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
  let savedMetadata: Record<string, unknown> = {};
  await page.route("https://test.supabase.co/**", async (route) => {
    if (route.request().method() === "PUT")
      savedMetadata = {
        ...savedMetadata,
        ...route.request().postDataJSON().data,
      };
    return route.fulfill({
      json: {
        id: customer,
        email: "parent@example.test",
        email_confirmed_at: "2026-01-01",
        app_metadata: {},
        user_metadata: savedMetadata,
      },
    });
  });
  const data: Record<string, any> = {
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
  testDashboard = data;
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
    if (body.action === "cancel")
      data.lessons.find((l: any) => l.id === body.payload.id).status =
        "canceled";
    return route.fulfill({ json: { ok: true, status: "pending" } });
  });
});
test("parent requests Play with a Coach and sees pending confirmation", async ({
  page,
}) => {
  await page.goto("/book?type=play");
  await page.getByLabel("Duration").selectOption("90");
  await page
    .getByLabel("What would you like to play?")
    .selectOption("Singles matches");
  await expect(page.getByText("$45", { exact: true })).toBeVisible();
  await page.getByLabel("Adult / guardian name").fill("Test Parent");
  await page.getByLabel("Adult / guardian email").fill("parent@example.com");
  await page.getByLabel("Preferred date (Pacific)").fill("2027-01-04");
  await page.getByLabel("Preferred time (Pacific)").selectOption("10:00");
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
  expect(sent?.payload.lesson_type).toBe("play");
  expect(sent?.payload.duration).toBe(90);
  expect(sent?.payload.play_preference).toBe("Singles matches");
  expect(sent?.payload).not.toHaveProperty("cents");
});
test("group pricing separates player cost from package total", async ({
  page,
}) => {
  await page.route("**/api/coach", (route) =>
    route.fulfill({
      json: {
        mode: "live",
        pricing,
        courts: [],
        packages: [
          { id: "group-five", lesson_type: "group", lessons: 5, cents: 11500 },
        ],
      },
    }),
  );
  await page.goto("/book?type=group");
  await page.getByLabel("Participants").selectOption("3");
  await page.getByLabel("Single lesson or package").selectOption("group-five");
  await expect(page.locator(".estimate-bar")).toContainText("$345");
  await expect(page.locator(".estimate-bar")).toContainText("$115 per player");
  await page.getByLabel("Duration").selectOption("90");
  await expect(page.getByLabel("Single lesson or package")).toHaveCount(0);
  await expect(page.locator(".estimate-bar")).toContainText("$112.50");
  await expect(page.getByText(/30 minutes of coached gameplay/)).toBeVisible();
});

test("all dashboard tabs render and requests approve", async ({
  page,
}, info) => {
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Your coaching, at a glance." }),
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
  await page.getByLabel("Adult / guardian email").fill("parent@example.com");
  await page.getByLabel("I am an adult participant").check();
  const date = page.getByLabel("Preferred date (Pacific)");
  const time = page.getByLabel("Preferred time (Pacific)");
  await date.fill("2027-01-01");
  await page.getByRole("button", { name: "Submit lesson request" }).click();
  expect(submitted).toBe(0);
  expect(
    await date.evaluate(
      (input: HTMLInputElement) => input.validity.rangeUnderflow,
    ),
  ).toBe(true);
  await date.fill("2027-01-02");
  await expect(time.locator('option[value="09:30"]')).toBeDisabled();
  await expect(time.locator('option[value="10:00"]')).toBeEnabled();
  await date.fill("2027-01-04");
  await time.selectOption("10:30");
  await page.getByRole("button", { name: "Submit lesson request" }).click();
  await expect(page.getByRole("alert")).toContainText("already have");
  await expect(page.getByLabel("Adult / guardian name")).toHaveValue(
    "Test Parent",
  );
  await expect(date).toHaveValue("2027-01-04");
  await expect(time).toHaveValue("10:30");
});

test("calendar shows booked lessons by default and preserves canceled lessons in history", async ({
  page,
}, info) => {
  testDashboard.lessons = ["approved", "canceled", "weather", "completed"].map(
    (status, i) => ({
      id: "lesson-" + i,
      customer_id: customer,
      court_id: court,
      lesson_type: "private",
      starts_at: `2027-01-0${4 + i}T18:00:00Z`,
      ends_at: `2027-01-0${4 + i}T19:00:00Z`,
      status,
      cents: 4000,
    }),
  );
  await page.goto("/admin");
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await page.getByLabel("Jump to date").fill("2027-01-04");
  await expect(page.locator(".lesson-chip")).toHaveCount(1);
  await expect(page.locator(".lesson-card")).toHaveCount(1);
  await expect(page.locator("#lesson-lesson-1")).toHaveCount(0);
  await page.screenshot({
    path: `docs/calendar-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect(page.locator(".calendar-blank")).toHaveCount(4);
  await expect(page.locator(".schedule-day")).toHaveCount(31);
  await page.getByRole("button", { name: "Next period" }).click();
  await expect(
    page.getByRole("heading", { name: "February 2027" }),
  ).toBeVisible();
  await expect(page.locator(".lesson-chip")).toHaveCount(0);
  await page.getByRole("button", { name: "Previous period" }).click();
  await page.locator("#lesson-lesson-0 summary").click();
  await expect(page.locator("#lesson-lesson-0")).toContainText(
    "Private Coaching",
  );
  await expect(page.locator("#lesson-lesson-0")).toContainText(
    "Test approved court",
  );
  await expect(page.locator("#lesson-lesson-0")).toContainText("60 min");
  await expect(page.locator("#lesson-lesson-0")).toContainText("Unpaid");
  await page
    .getByRole("button", { name: "Cancel lesson", exact: true })
    .click();
  await expect(page.locator(".lesson-chip")).toHaveCount(0);
  await expect(page.locator(".lesson-card")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Lesson history", exact: true })
    .click();
  await expect(page.locator(".lesson-card")).toHaveCount(4);
  await expect(page.locator("#lesson-lesson-0")).toContainText("Canceled");
  await expect(page.locator("#lesson-lesson-3")).toContainText("Completed");
});
test("customer hiding persists and can be reversed without deleting records", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await page.locator("summary").filter({ hasText: "Test Parent" }).click();
  await page
    .getByRole("button", { name: "Hide customer", exact: true })
    .click();
  await expect(
    page.locator("summary").filter({ hasText: "Test Parent" }),
  ).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await expect(
    page.locator("summary").filter({ hasText: "Test Parent" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Show hidden customers" }).click();
  await page.locator("summary").filter({ hasText: "Test Parent" }).click();
  await page
    .getByRole("button", { name: "Restore customer", exact: true })
    .click();
  await expect(
    page.locator("summary").filter({ hasText: "Test Parent" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Show active customers" }).click();
  await expect(
    page.locator("summary").filter({ hasText: "Test Parent" }),
  ).toBeVisible();
  expect(testDashboard.customers).toHaveLength(1);
  expect(calls.some((c) => c.action === "block" || c.action === "delete")).toBe(
    false,
  );
});
test("sign out leaves the private dashboard", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Private sign-in" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Dashboard", exact: true }),
  ).toHaveCount(0);
});
test("booking page disables unavailable, busy, and overflowing 90-minute slots", async ({
  page,
}) => {
  await page.route("**/api/coach", (route) =>
    route.fulfill({
      json: {
        mode: "live",
        pricing: [
          { id: "p60", lesson_type: "private", duration: 60, cents: 3000 },
          { id: "p90", lesson_type: "private", duration: 90, cents: 4500 },
        ],
        packages: [],
        courts: [
          {
            id: court,
            name: "Bellingham High School",
            hours: { "1": ["09:00", "17:00"] },
          },
        ],
        availability: [
          {
            weekday: 1,
            override_date: null,
            start_time: "09:00",
            end_time: "17:00",
            enabled: true,
          },
        ],
        blocked_ranges: [],
        busy_ranges: [
          {
            starts_at: "2027-01-04T19:00:00Z", // 11:00 AM Pacific
            reserved_until: "2027-01-04T20:15:00Z", // 12:15 PM Pacific
          },
        ],
        buffer_minutes: 15,
        booking_window: {
          min_notice_hours: 12,
          max_advance_days: 30,
          earliest_local: "2027-01-04T07:00",
          latest_local: "2027-01-31T20:00",
        },
      },
    }),
  );
  await page.goto("/book");
  await page.getByLabel("Preferred date (Pacific)").fill("2027-01-04");
  const time = page.getByLabel("Preferred time (Pacific)");
  await expect(time.locator('option[value="08:30"]')).toBeDisabled();
  await expect(time.locator('option[value="09:30"]')).toBeEnabled();
  await expect(time.locator('option[value="10:00"]')).toBeDisabled();
  await expect(time.locator('option[value="16:00"]')).toBeEnabled();
  await page.getByLabel("Duration").selectOption("90");
  await expect(time.locator('option[value="09:30"]')).toBeDisabled();
  await expect(time.locator('option[value="16:00"]')).toBeDisabled();
  await expect(time.locator('option[value="15:30"]')).toBeEnabled();
});
