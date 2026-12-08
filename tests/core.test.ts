import { describe, it, expect, vi, beforeEach } from "vitest";
import { requestSchema } from "../src/validation";
import { money, business } from "../src/content";
import { onRequestPost } from "../functions/api/coach";
const user = {
  id: "20000000-0000-4000-8000-000000000001",
  email_confirmed_at: "2026-01-01",
};
const from = vi.fn();
const rpc = vi.fn();
const getUser = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser }, from, rpc }),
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
) =>
  onRequestPost({
    env,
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
  rpc.mockResolvedValue({ data: true, error: null });
});
describe("booking validation", () => {
  it("accepts valid parent request", () =>
    expect(requestSchema.safeParse(request).success).toBe(true));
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
  it("package savings match brief", () => {
    for (const [type, offers] of Object.entries(business.packages))
      for (const [count, cents] of offers)
        expect(
          count * (type === "private" ? 4000 : 3000) - cents,
        ).toBeGreaterThan(0);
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
  it("rejects honeypot before calling Turnstile", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch");
    expect((await call("interest", { website: "spam" })).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockRestore();
  });
  it("enforces server rate limit", async () => {
    rpc.mockResolvedValue({ data: false });
    expect((await call("interest")).status).toBe(429);
  });
  it("rejects invalid Turnstile token", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ success: false }))),
    );
    expect((await call("interest", { turnstile: "bad" })).status).toBe(400);
    vi.unstubAllGlobals();
  });
  it("rejects Turnstile wrong hostname", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ success: true, hostname: "attacker.example" }),
          ),
        ),
    );
    expect((await call("interest", { turnstile: "bad" })).status).toBe(400);
    vi.unstubAllGlobals();
  });
  it("rejects replayed challenge", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ success: true, hostname: "tennis.example" }),
          ),
        ),
    );
    from.mockReturnValue({
      insert: async () => ({ error: { code: "23505" } }),
    });
    expect((await call("interest", { turnstile: "used" })).status).toBe(400);
    vi.unstubAllGlobals();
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
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(
              JSON.stringify({ success: true, hostname: "tennis.example" }),
            ),
          ),
      );
      from.mockReturnValue({ insert: async () => ({ error: null }) });
      rpc.mockImplementation(async (name) =>
        name === "consume_rate"
          ? { data: true, error: null }
          : { data: null, error },
      );
      try {
        const response = await call("request", {
          ...request,
          turnstile: "test-challenge",
        });
        expect(response.status).toBe(400);
        expect((await response.json()).error).toContain(expected);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});
