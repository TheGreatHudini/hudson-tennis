import { test, expect } from "@playwright/test";
const pages = [
  "/",
  "/about",
  "/lessons",
  "/history",
  "/faq",
  "/book",
  "/contact",
  "/privacy",
  "/terms",
  "/cancellation",
  "/admin",
];
for (const path of pages)
  test(`page ${path} renders without overflow`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("h1,h2").first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
    if (path === "/admin")
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex,nofollow",
      );
  });
test("booking CTA opens direct prelaunch interest form without login or CAPTCHA", async ({
  page,
}) => {
  await page.route("**/api/coach", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ mode: "prelaunch" }),
    });
  });
  await page.goto("/");
  await page
    .locator(".hero")
    .getByRole("link", { name: "Book a Lesson", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "First in line. First on court." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Register interest" }),
  ).toBeEnabled();
});
test("direct live booking submits with contact details", async ({ page }) => {
  let submitted: Record<string, unknown> | null = null;
  await page.route("**/api/coach", async (route) => {
    const body = route.request().postDataJSON() as {
      action: string;
      payload: Record<string, unknown>;
    };
    if (body.action === "catalog") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "live",
          pricing: [
            { id: "p1", lesson_type: "private", duration: 60, cents: 3000 },
          ],
          packages: [],
          courts: [],
        }),
      });
      return;
    }
    submitted = body.payload;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, status: "pending" }),
    });
  });
  await page.goto("/book");
  await page.getByLabel("Preferred date (Pacific)").fill("2027-01-01");
  await page.getByLabel("Preferred time (Pacific)").selectOption("10:30");
  await page.locator('input[name="name"]').fill("Alex Parent");
  await page.locator('input[name="email"]').fill("alex@example.com");
  const consent = page.getByRole("checkbox", {
    name: /give permission for the minor to participate/,
  });
  await expect(consent).toHaveAttribute("required", "");
  await expect(page.getByRole("link", { name: /waiver/i })).toHaveCount(0);
  await consent.check();
  await page.getByRole("button", { name: "Submit lesson request" }).click();
  await expect(
    page.getByText(/Your request is pending Hudson’s approval/),
  ).toBeVisible();
  expect(submitted?.email).toBe("alex@example.com");
  expect(submitted?.name).toBe("Alex Parent");
  expect(submitted?.guardian).toBe(true);
});
test("FAQ keyboard interaction", async ({ page }) => {
  await page.goto("/faq");
  const question = page
    .locator("summary")
    .filter({ hasText: "Who are lessons for?" });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Children, teenagers, beginners/)).toBeVisible();
});
test("public pricing avoids stale fallback rates and records stay verified", async ({
  page,
}) => {
  await page.goto("/lessons");
  await expect(
    page.getByRole("heading", { name: "Play with a Coach" }),
  ).toBeVisible();
  await expect(page.getByText("$40", { exact: true })).toHaveCount(0);
  await page.goto("/history");
  await expect(page.getByRole("cell", { name: "Freshman" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Senior" })).toHaveCount(0);
  await expect(page.getByText("76.1%", { exact: false })).toHaveCount(0);
});
test("navigation works on desktop and mobile", async ({ page }, info) => {
  await page.goto("/");
  if (info.project.name === "mobile")
    await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Your coach" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Hi, I’m Hudson." }),
  ).toBeVisible();
});
test("capture homepage", async ({ page }, info) => {
  await page.goto("/");
  await page.screenshot({
    path: `docs/home-${info.project.name}.png`,
    fullPage: true,
  });
});

test("live duration pricing and photo-free pages", async ({ page }) => {
  await page.route("**/api/coach", (route) =>
    route.fulfill({
      json: {
        mode: "live",
        pricing: [
          { id: "p90", lesson_type: "private", duration: 90, cents: 4500 },
          { id: "p60", lesson_type: "private", duration: 60, cents: 3000 },
          { id: "g60", lesson_type: "group", duration: 60, cents: 2500 },
          { id: "g90", lesson_type: "group", duration: 90, cents: 3750 },
          { id: "play", lesson_type: "play", duration: 60, cents: 3000 },
        ],
      },
    }),
  );
  await page.goto("/lessons");
  await expect(
    page.locator(".other-durations").getByText("$37.50", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "No package purchases or payments are accepted during prelaunch.",
      { exact: false },
    ),
  ).toHaveCount(0);
  await page.goto("/about");
  await expect(
    page.getByRole("img", {
      name: "Tennis racket and ball on an illustrated blue court",
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/photograph goes here|photography coming soon/),
  ).toHaveCount(0);
});
test("trailing-slash routes keep page titles and admin noindex", async ({
  page,
}) => {
  await page.goto("/about/");
  await expect(page).toHaveTitle(
    "Meet Hudson Daughters | Hudson Tennis Coaching",
  );
  await page.goto("/admin/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex,nofollow",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Private sign-in" }),
  ).toBeVisible();
  await expect(page.getByLabel("Admin email")).toBeVisible();
});

test("a catalog outage keeps the booking page out of prelaunch mode", async ({
  page,
}) => {
  await page.route("**/api/coach", (route) =>
    route.fulfill({ status: 503, json: { error: "Unavailable" } }),
  );
  await page.goto("/book/");
  await expect(
    page.getByText("Booking options are temporarily unavailable."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "First in line. First on court." }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Contact Hudson about a lesson." }),
  ).toHaveAttribute("href", "/contact");
});
