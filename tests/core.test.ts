import { describe, it, expect, vi, beforeEach } from "vitest";
import { requestSchema } from "../src/validation";
import { money } from "../src/content";
import { onRequestPost } from "../functions/api/coach";
const user = {
  id: "20000000-0000-4000-8000-000000000001",
  email_confirmed_at: "2026-01-01",
};
const from = vi.fn();
const rpc = vi.fn();
const getUser = vi.fn();
const createUser = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser, admin: { createUser } }, from, rpc }),
}));
const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-only",
  PUBLIC_SITE_URL: "https://tennis.example",
  TURNSTILE_SECRET_KEY: "test-only",
  RATE_LIMIT_SALT: "test-only",
};
const call = (
  action: string,
  payload: Record<string, unknown> = {},
  headers: Record<string, string> = {},
  overrides = {},
) =>
  onRequestPost({
    env: { ...env, ...overrides },
    request: new Request("https://tennis.example/api/coach", {
      method: "POST",
      headers: {
        Origin: "https://tennis.example",
        "Content-Type": "application/json",
        Authorization: "Bearer test-token",
        ...headers,
      },
      body: JSON.stringify({ action, payload }),
    }),
  });
const request = {
  name: "Parent",
  email: "parent@example.com",
  phone: "",
  lesson_type: "private",
  duration: 60,
  participants: 1,
  preferred_local: "2027-01-01T10:00",
  court_id: null,
  package_id: null,
  level: "Beginner",
  goals: "Serve",
  adult_rackets: 1,
  junior_rackets: 0,
  recurrence: "One time",
  recurrence_notes: "",
  referral: "",
  guardian: true,
};
beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user }, error: null });
  createUser.mockResolvedValue({ data: { user }, error: null });
  from.mockReturnValue({
    select: () => ({
      eq: (column: string) => ({
        maybeSingle: async () => ({
          data: column === "email" ? { id: user.id } : null,
        }),
      }),
    }),
  });
  rpc.mockResolvedValue({ data: true, error: null });
});
describe("booking validation", () => {
  it("accepts valid parent request", () =>
    expect(requestSchema.safeParse(request).success).toBe(true));
  it("accepts 30-minute time increments and rejects arbitrary minutes", () => {
    expect(
      requestSchema.safeParse({
        ...request,
        preferred_local: "2027-01-01T10:30",
      }).success,
    ).toBe(true);
    expect(
      requestSchema.safeParse({
        ...request,
        preferred_local: "2027-01-01T10:15",
      }).success,
    ).toBe(false);
  });
  it.each([
    { participants: 2 },
    { adult_rackets: 2 },
    { guardian: false },
    { name: "X" },
    { duration: 0 },
    { goals: "x".repeat(1001) },
  ])("rejects invalid fields %s", (patch) =>
    expect(requestSchema.safeParse({ ...request, ...patch }).success).toBe(
      false,
    ),
  );
  it("group requires 2–4 players", () => {
    expect(
      requestSchema.safeParse({ ...request, lesson_type: "group" }).success,
    ).toBe(false);
    expect(
      requestSchema.safeParse({
        ...request,
        lesson_type: "group",
        participants: 4,
      }).success,
    ).toBe(true);
  });
  it("formats integer cents", () => {
    expect(money(4000)).toBe("$40");
    expect(money(3833)).toBe("$38.33");
  });
  it("validates Play with a Coach preferences and package restrictions", () => {
    const play = {
      ...request,
      lesson_type: "play",
      duration: 90,
      play_preference: "Singles matches",
    };
    expect(requestSchema.safeParse(play).success).toBe(true);
    expect(requestSchema.safeParse({ ...play, participants: 2 }).success).toBe(
      false,
    );
    expect(requestSchema.safeParse({ ...play, duration: 45 }).success).toBe(
      false,
    );
    expect(
      requestSchema.safeParse({ ...play, play_preference: "Other" }).success,
    ).toBe(false);
    expect(
      requestSchema.safeParse({ ...play, duration: 60, package_id: user.id })
        .success,
    ).toBe(false);
    expect(money(3750)).toBe("$37.50");
  });
});
describe("API boundaries", () => {
  it("rejects foreign origin", async () =>
    expect(
      (await call("dashboard", {}, { Origin: "https://attacker.example" }))
        .status,
    ).toBe(403));
  it("rejects missing authentication", async () =>
    expect((await call("dashboard", {}, { Authorization: "" })).status).toBe(
      401,
    ));
  it("rejects unverified email", async () => {
    getUser.mockResolvedValue({
      data: { user: { ...user, email_confirmed_at: null } },
      error: null,
    });
    expect((await call("dashboard")).status).toBe(401);
  });
  it("rejects non-admin", async () => {
    from.mockReturnValue({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: null }) }),
      }),
    });
    expect((await call("dashboard")).status).toBe(403);
  });
  it("rejects honeypot", async () => {
    expect((await call("interest", { website: "spam" })).status).toBe(400);
  });
  it("rejects spam links", async () => {
    expect(
      (
        await call("interest", {
          name: "https://spam.example",
          email: "parent@example.com",
          message: "hi",
          referral: "",
          guardian: true,
        })
      ).status,
    ).toBe(400);
  });
  it("enforces server rate limit", async () => {
    rpc.mockResolvedValue({ data: false });
    expect(
      (
        await call("interest", {
          name: "Parent",
          email: "parent@example.com",
          message: "hi",
          referral: "",
          guardian: true,
        })
      ).status,
    ).toBe(429);
  });
  it("allows direct booking request without login or CAPTCHA", async () => {
    const r = await call("request", request, { Authorization: "" });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, status: "pending" });
  });
  it("rate-limits send_otp and never enumerates non-admins", async () => {
    const ok = await call(
      "send_otp",
      { email: "anyone@example.com", admin: true },
      { Authorization: "" },
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true });
    rpc.mockResolvedValue({ data: false });
    const limited = await call(
      "send_otp",
      { email: "anyone@example.com", admin: true },
      { Authorization: "" },
    );
    expect(limited.status).toBe(429);
  });
  it("unconfigured service never pretends a booking succeeded", async () => {
    const r = await onRequestPost({
      env: { ...env, SUPABASE_URL: "" },
      request: new Request("https://tennis.example/api/coach", {
        method: "POST",
        headers: {
          Origin: "https://tennis.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "request", payload: {} }),
      }),
    });
    expect(r.status).toBe(503);
  });
});

describe("request rejection guidance", () => {
  it.each([
    [
      { code: "P0001", message: "Date is outside the booking window" },
      "too soon",
    ],
    [{ code: "23505", message: "duplicate private key" }, "already have"],
    [
      { code: "P0001", message: "Pending request limit reached" },
      "waiting for approval",
    ],
  ])(
    "returns a useful safe failure from the booking endpoint",
    async (error, expected) => {
      rpc.mockImplementation(async (name) =>
        name === "consume_rate"
          ? { data: true, error: null }
          : { data: null, error },
      );
      const response = await call("request", request, { Authorization: "" });
      expect(response.status).toBe(400);
      expect((await response.json()).error).toContain(expected);
    },
  );
});

it("sends usable branded request and approval confirmations through Brevo", async () => {
  const fetchEmail = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetchEmail);
  const mail = {
    BREVO_API_KEY: "test",
    BREVO_SENDER_EMAIL: "coach@example.test",
  };
  const message = () => JSON.parse(String(fetchEmail.mock.calls[0][1]?.body));
  try {
    const pending = await call(
      "request",
      { ...request, package_id: user.id },
      { Authorization: "" },
      mail,
    );
    expect(pending.status).toBe(200);
    expect(message()).toMatchObject({
      subject: "Tennis lesson request received",
      to: [{ email: request.email }],
      replyTo: { email: mail.BREVO_SENDER_EMAIL },
    });
    expect(message().headers?.["X-Entity-Ref-ID"]).toBeTruthy();
    expect(message().textContent).toContain("Full payment must be confirmed");
    expect(message().htmlContent).toContain("Private Coaching");

    fetchEmail.mockClear();
    from.mockImplementation((table) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === "administrators"
                ? { user_id: user.id }
                : { name: "Test court" },
          }),
          single: async () => ({
            data:
              table === "lessons"
                ? {
                    customer_id: user.id,
                    court_id: user.id,
                    lesson_type: "group",
                    starts_at: "2027-01-04T18:00:00Z",
                    ends_at: "2027-01-04T19:30:00Z",
                  }
                : { email: request.email, name: "<Parent>" },
          }),
        }),
      }),
    }));
    rpc.mockResolvedValue({ data: { id: user.id }, error: null });
    const approval = await call(
      "approve",
      { id: user.id, court_id: user.id },
      {},
      mail,
    );
    expect(approval.status).toBe(200);
    expect(message().subject).toBe("Your tennis lesson is confirmed");
    expect(message().textContent).toContain("30 minutes of coached gameplay");
    expect(message().textContent).toContain("Cash or Venmo");
    expect(message().htmlContent).toContain("&lt;Parent&gt;");
    expect(message().htmlContent).toContain("Test court");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("uses exact email identity and preserves a saved contact on public requests", async () => {
  const eq = vi.fn(() => ({
    maybeSingle: async () => ({
      data: { id: user.id, name: "Saved Parent", phone: "555-0110" },
    }),
  }));
  from.mockReturnValue({ select: () => ({ eq }) });
  const response = await call(
    "request",
    {
      ...request,
      email: "Parent_Test@example.com",
      name: "Request Parent",
      phone: "555-0120",
    },
    { Authorization: "" },
  );
  expect(response.status).toBe(200);
  expect(eq).toHaveBeenCalledWith("email", "parent_test@example.com");
  expect(rpc).toHaveBeenCalledWith(
    "submit_request",
    expect.objectContaining({
      p_user: user.id,
      p_data: expect.objectContaining({
        name: "Saved Parent",
        phone: "555-0110",
        submitted_name: "Request Parent",
        submitted_phone: "555-0120",
      }),
    }),
  );
});
