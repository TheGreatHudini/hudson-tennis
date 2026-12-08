import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { Auth } from "./Booking";
import { api, localDate, supabase } from "./lib";
import type { Row } from "./lib";
import { money } from "./content";

const tabs = [
  "Overview",
  "Requests",
  "Calendar",
  "Customers",
  "Packages",
  "Revenue",
  "Weather",
  "Reviews",
  "Settings",
  "Referrals",
];
const templates: Record<string, Row> = {
  courts: {
    name: "New court",
    address: "",
    map_url: "",
    approved: false,
    enabled: false,
    closed: false,
    hours: { "1": ["09:00", "17:00"] },
    season_start: null,
    season_end: null,
    instructions: "",
  },
  availability: {
    weekday: 1,
    override_date: null,
    start_time: "09:00",
    end_time: "17:00",
    enabled: true,
  },
  blocked_dates: { starts_at: "", ends_at: "", reason: "" },
  pricing: {
    lesson_type: "private",
    duration: 60,
    cents: 4000,
    approved: false,
    enabled: false,
  },
  packages: {
    lesson_type: "private",
    lessons: 3,
    cents: 11500,
    enabled: false,
  },
};
const labels: Record<string, string> = {
  business_settings: "Business & launch",
  courts: "Court locations",
  pricing: "Lesson prices",
  packages: "Package offers",
  equipment: "Racket inventory",
  availability: "Weekly / date availability",
  blocked_dates: "Blocked / vacation times",
  recurring_schedules: "Recurring requests",
};
const editableFields: Record<string, string[]> = {
  business_settings: [
    "mode",
    "launch_checks",
    "buffer_minutes",
    "max_daily_minutes",
    "min_notice_hours",
    "max_advance_days",
    "max_pending",
    "content",
  ],
  courts: [
    "name",
    "address",
    "map_url",
    "approved",
    "enabled",
    "closed",
    "hours",
    "season_start",
    "season_end",
    "instructions",
  ],
  pricing: ["lesson_type", "duration", "cents", "approved", "enabled"],
  packages: ["lesson_type", "lessons", "cents", "enabled"],
  equipment: ["quantity"],
  availability: [
    "weekday",
    "override_date",
    "start_time",
    "end_time",
    "enabled",
  ],
  blocked_dates: ["starts_at", "ends_at", "reason"],
  customers: ["notes", "additional_verification", "deposit_required"],
  reviews: ["approved"],
  recurring_schedules: ["description", "approved"],
};
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const launchLabels: Record<string, string> = {
  court_permission: "Permission to coach at the selected courts",
  licensing: "Business licensing requirements reviewed",
  insurance_waiver: "Insurance and participant waiver ready",
  age_requirements: "Age and guardian requirements reviewed",
  contact: "Business contact information confirmed",
  prices_records: "Prices and public records verified",
};
function SettingsObject({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Row;
  onChange: (v: Row) => void;
}) {
  if (name === "hours")
    return (
      <fieldset className="settings-group">
        <legend>Court hours · Pacific time</legend>
        {weekdays.map((day, i) => (
          <div className="hours-row" key={day}>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={!!value[i]}
                onChange={(e) => {
                  const next = { ...value };
                  if (e.target.checked) next[i] = ["09:00", "17:00"];
                  else delete next[i];
                  onChange(next);
                }}
              />
              {day}
            </label>
            <label className="field">
              <span className="sr-only">{day} opening time</span>
              <input
                type="time"
                required={!!value[i]}
                disabled={!value[i]}
                value={value[i]?.[0] || ""}
                onChange={(e) =>
                  onChange({ ...value, [i]: [e.target.value, value[i][1]] })
                }
              />
            </label>
            <label className="field">
              <span className="sr-only">{day} closing time</span>
              <input
                type="time"
                required={!!value[i]}
                disabled={!value[i]}
                value={value[i]?.[1] || ""}
                onChange={(e) =>
                  onChange({ ...value, [i]: [value[i][0], e.target.value] })
                }
              />
            </label>
          </div>
        ))}
      </fieldset>
    );
  if (name === "launch_checks")
    return (
      <fieldset className="settings-group">
        <legend>Ready to accept bookings</legend>
        <p className="small">
          Confirm each item only when it is complete. These checks are required
          before live bookings can open.
        </p>
        {Object.entries(launchLabels).map(([key, label]) => (
          <label className="checkbox" key={key}>
            <input
              type="checkbox"
              checked={value[key] === true}
              onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </fieldset>
    );
  return (
    <fieldset className="settings-group">
      <legend>Public website content</legend>
      <p className="small">
        Leave a field empty to use the original site copy. No personal photo is
        needed.
      </p>
      {["biography", "experience", "email", "phone", "highlights"].map(
        (key) => (
          <label className="field" key={key}>
            {key === "highlights"
              ? "Highlights (one per line)"
              : key.charAt(0).toUpperCase() + key.slice(1)}
            <textarea
              value={
                Array.isArray(value[key])
                  ? value[key].join("\n")
                  : value[key] || ""
              }
              onChange={(e) => {
                const next = { ...value };
                if (!e.target.value.trim()) delete next[key];
                else
                  next[key] =
                    key === "highlights"
                      ? e.target.value
                          .split("\n")
                          .map((s) => s.trim())
                          .filter(Boolean)
                      : e.target.value;
                onChange(next);
              }}
            />
          </label>
        ),
      )}
    </fieldset>
  );
}
function Editor({
  table,
  row,
  save,
}: {
  table: string;
  row: Row;
  save: (action: string, data: Row) => Promise<void>;
}) {
  const [value, setValue] = useState<Row>(row);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="admin-card"
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        setSaving(true);
        try {
          await save("save", { table, row: value });
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <h3>{row.name || labels[table] || "Edit details"}</h3>
      <div className="form-grid">
        {editableFields[table].map((k) => {
          const v = value[k];
          if (k === "cents")
            return (
              <label className="field" key={k}>
                Price in dollars
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={v / 100}
                  onChange={(e) =>
                    setValue({
                      ...value,
                      cents: Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
              </label>
            );
          if (["hours", "launch_checks", "content"].includes(k))
            return (
              <SettingsObject
                key={k}
                name={k}
                value={v || {}}
                onChange={(next) => setValue({ ...value, [k]: next })}
              />
            );
          if (k === "mode")
            return (
              <label className="field" key={k}>
                Booking status
                <select
                  value={v}
                  onChange={(e) => setValue({ ...value, [k]: e.target.value })}
                >
                  <option value="prelaunch">
                    Prelaunch · collect interest only
                  </option>
                  <option value="live">Live · accept lesson requests</option>
                </select>
              </label>
            );
          if (k === "weekday")
            return (
              <label className="field" key={k}>
                Day of the week
                <select
                  value={v ?? ""}
                  onChange={(e) =>
                    setValue({
                      ...value,
                      weekday:
                        e.target.value === "" ? null : Number(e.target.value),
                      override_date: null,
                    })
                  }
                >
                  <option value="">Use a specific date instead</option>
                  {weekdays.map((day, i) => (
                    <option key={day} value={i}>
                      {day}
                    </option>
                  ))}
                </select>
              </label>
            );
          if (
            [
              "start_time",
              "end_time",
              "override_date",
              "season_start",
              "season_end",
            ].includes(k)
          )
            return (
              <label className="field" key={k}>
                {k.replaceAll("_", " ")}
                <input
                  type={k.endsWith("time") ? "time" : "date"}
                  value={v ?? ""}
                  onChange={(e) =>
                    setValue({
                      ...value,
                      [k]: e.target.value || null,
                      ...(k === "override_date" && e.target.value
                        ? { weekday: null }
                        : {}),
                    })
                  }
                />
              </label>
            );
          if (k === "lesson_type")
            return (
              <label className="field" key={k}>
                Lesson type
                <select
                  value={v}
                  onChange={(e) => setValue({ ...value, [k]: e.target.value })}
                >
                  <option value="private">Private coaching</option>
                  <option value="group">Small group</option>
                </select>
              </label>
            );
          if (typeof v === "boolean")
            return (
              <label className="checkbox" key={k}>
                <input
                  type="checkbox"
                  checked={v}
                  onChange={(e) =>
                    setValue({ ...value, [k]: e.target.checked })
                  }
                />
                {k.replaceAll("_", " ")}
              </label>
            );
          if (v !== null && typeof v === "object")
            return (
              <label className="field" key={k}>
                {k.replaceAll("_", " ")}
                <textarea
                  className="json-editor"
                  defaultValue={JSON.stringify(v, null, 2)}
                  onChange={(e) => {
                    try {
                      setValue({ ...value, [k]: JSON.parse(e.target.value) });
                      setError("");
                    } catch {
                      setError("Enter valid JSON before saving.");
                    }
                  }}
                />
              </label>
            );
          return (
            <label className="field" key={k}>
              {k.replaceAll("_", " ")}
              <input
                type={typeof v === "number" ? "number" : "text"}
                value={v ?? ""}
                onChange={(e) =>
                  setValue({
                    ...value,
                    [k]:
                      typeof v === "number"
                        ? Number(e.target.value)
                        : e.target.value || null,
                  })
                }
              />
            </label>
          );
        })}
      </div>
      {table === "business_settings" && (
        <p className="small">
          Open live bookings only after all six launch checks are complete.
          Review all legal drafts separately. Changes are applied when you save.
        </p>
      )}
      {table === "courts" && (
        <p className="small">
          Select the days this court is available and enter opening and closing
          times. All times are Pacific. Closed days cannot accept bookings.
        </p>
      )}
      {table === "availability" && (
        <p className="small">
          Choose a weekly day or a specific date. A specific date replaces the
          weekly schedule. A disabled date override blocks that whole date.
        </p>
      )}
      <button
        className="button"
        disabled={saving || error === "Enter valid JSON before saving."}
      >
        Save changes
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
function CSV({ rows, name }: { rows: Row[]; name: string }) {
  return (
    <button
      className="small-button"
      onClick={() => {
        const keys = Array.from(new Set(rows.flatMap(Object.keys)));
        const quote = (v: unknown) => {
          let s = typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
          if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        };
        const csv = [
          keys.map(quote).join(","),
          ...rows.map((r) => keys.map((k) => quote(r[k])).join(",")),
        ].join("\r\n");
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `hudson-${name}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      Export {name} CSV
    </button>
  );
}
export function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Row | null>(null);
  const [tab, setTab] = useState("Overview");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState("business_settings");
  const [newEntry, setNewEntry] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setData({
        ...(await api("dashboard")),
        loaded_at: new Date().toISOString(),
      });
      setMessage("");
    } catch (e) {
      setMessage((e as Error).message);
      setData(null);
    }
  }, []);
  useEffect(() => {
    if (session) void Promise.resolve().then(refresh);
  }, [session, refresh]);
  const save = async (action: string, payload: Row) => {
    setBusy(true);
    try {
      await api(action, payload);
      await refresh();
      setMessage("Saved.");
      setNewEntry(false);
    } catch (e) {
      setMessage((e as Error).message);
      throw e;
    } finally {
      setBusy(false);
    }
  };
  const act = (action: string, payload: Row) => {
    void save(action, payload).catch(() => {});
  };
  if (!session)
    return (
      <main className="wrap page">
        <Auth admin onSession={setSession} />
      </main>
    );
  if (!data)
    return (
      <main className="wrap page">
        <h1>Private dashboard</h1>
        <p role="alert">{message || "Checking administrator access…"}</p>
        <button
          className="small-button"
          onClick={() => supabase?.auth.signOut()}
        >
          Sign out
        </button>
      </main>
    );
  const customers: Row[] = data.customers,
    requests: Row[] = data.booking_requests,
    lessons: Row[] = data.lessons,
    purchases: Row[] = data.package_purchases,
    payments: Row[] = data.payments;
  const customer = (id: string) => customers.find((c) => c.id === id);
  const balance = (row: Row, kind = "lesson_id") =>
    payments.filter((p) => p[kind] === row.id).reduce((s, p) => s + p.cents, 0);
  const now = new Date(data.loaded_at);
  const dateKey = (d: Date) =>
    d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const today = dateKey(now);
  const month = today.slice(0, 7);
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 6);
  const collected = payments
    .filter((p) => dateKey(new Date(p.created_at)).startsWith(month))
    .reduce((s, p) => s + p.cents, 0);
  const unpaid =
    lessons
      .filter(
        (l) =>
          ["approved", "completed"].includes(l.status) &&
          !l.package_purchase_id,
      )
      .reduce((s, l) => s + Math.max(0, l.cents - balance(l)), 0) +
    purchases.reduce(
      (s, p) => s + Math.max(0, p.cents - balance(p, "purchase_id")),
      0,
    );
  return (
    <main className="wrap page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">HUDSON / PRIVATE BUSINESS DESK</span>
          <h1 style={{ fontSize: 44 }}>Your court. Your business.</h1>
        </div>
        <button
          className="small-button"
          onClick={() => supabase?.auth.signOut()}
        >
          Sign out
        </button>
      </div>
      <div className="notice">
        Mode: <strong>{data.business_settings[0]?.mode}</strong> · Pacific time
        · {busy ? "Saving…" : "Changes require verified administrator access."}
      </div>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <nav className="admin-nav" aria-label="Dashboard">
        {tabs.map((t) => (
          <button
            className={tab === t ? "selected" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Overview" && (
        <>
          <div className="metrics">
            {[
              [
                String(requests.filter((r) => r.status === "pending").length),
                "Pending requests",
              ],
              [
                String(
                  lessons.filter(
                    (l) =>
                      l.status === "approved" &&
                      dateKey(new Date(l.starts_at)) === today,
                  ).length,
                ),
                "Today’s lessons",
              ],
              [money(collected), "Collected this month"],
              [money(unpaid), "Outstanding balances"],
              [
                money(
                  payments
                    .filter((p) => new Date(p.created_at) >= weekStart)
                    .reduce((s, p) => s + p.cents, 0),
                ),
                "Collected · last 7 days",
              ],
              [
                money(
                  lessons
                    .filter(
                      (l) =>
                        l.status === "approved" &&
                        new Date(l.starts_at) > now &&
                        !l.package_purchase_id,
                    )
                    .reduce((s, l) => s + l.cents, 0),
                ),
                "Scheduled lesson value · excludes prepaid packages",
              ],
              [
                String(
                  new Set(
                    lessons
                      .filter((l) => l.status === "approved")
                      .map((l) => l.customer_id),
                  ).size,
                ),
                "Customers with upcoming lessons",
              ],
              [String(customers.length), "Total customers"],
            ].map(([v, l]) => (
              <div className="metric" key={l}>
                <strong>{v}</strong>
                <span>{l}</span>
              </div>
            ))}
          </div>
          <h3>Monthly goal: $2,000–$3,000</h3>
          <progress
            value={collected}
            max={300000}
            aria-label="Monthly collected revenue toward $3,000"
          />
          <p>
            {money(collected)} collected. Projected revenue is not cash
            received.
          </p>
          <h3>Upcoming lessons</h3>
          {lessons
            .filter(
              (l) => l.status === "approved" && new Date(l.starts_at) > now,
            )
            .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
            .slice(0, 10)
            .map((l) => (
              <p key={l.id}>
                {localDate(l.starts_at)} · {customer(l.customer_id)?.name} ·{" "}
                {l.lesson_type}
              </p>
            ))}
        </>
      )}
      {tab === "Requests" && (
        <>
          {requests.length === 0 && <p>No requests yet.</p>}
          {requests
            .filter((r) => r.status === "pending")
            .map((r) => (
              <article className="admin-card" key={r.id}>
                <h3>
                  {customer(r.customer_id)?.name}{" "}
                  {r.suspicious ? "· flagged" : ""}
                </h3>
                <p>
                  {customer(r.customer_id)?.email} · {r.lesson_type} ·{" "}
                  {r.duration} min · {r.participants} player(s)
                  <br />
                  {localDate(r.preferred_at)} · Rackets: {r.adult_rackets} adult
                  / {r.junior_rackets} junior
                </p>
                <p>
                  {r.details.level} · {r.details.goals}
                  <br />
                  {r.details.recurrence}: {r.details.recurrence_notes}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    act("approve", {
                      id: r.id,
                      court_id: f.get("court_id"),
                      local_time: f.get("local_time") || undefined,
                      purchase_id: f.get("purchase_id") || undefined,
                    });
                  }}
                >
                  <div className="form-grid">
                    <label className="field">
                      Approved court
                      <select required name="court_id">
                        <option value="">Choose court</option>
                        {data.courts
                          .filter(
                            (c: Row) => c.approved && c.enabled && !c.closed,
                          )
                          .map((c: Row) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label className="field">
                      Change requested time (Pacific, optional)
                      <input type="datetime-local" name="local_time" />
                    </label>
                    <label className="field">
                      Use prepaid package
                      <select name="purchase_id">
                        <option value="">No package</option>
                        {purchases
                          .filter(
                            (p) =>
                              p.customer_id === r.customer_id &&
                              p.remaining > 0,
                          )
                          .map((p) => (
                            <option value={p.id} key={p.id}>
                              {p.remaining} remaining · {p.lesson_type} ·{" "}
                              {p.id.slice(0, 8)}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                  <div className="admin-actions">
                    <button className="button" disabled={busy}>
                      Approve appointment
                    </button>
                    <button
                      className="small-button"
                      type="button"
                      disabled={busy}
                      onClick={() => act("decline", { id: r.id })}
                    >
                      Decline
                    </button>
                    <button
                      className="small-button"
                      type="button"
                      onClick={() =>
                        act("flag", { id: r.id, value: !r.suspicious })
                      }
                    >
                      {r.suspicious ? "Clear flag" : "Flag suspicious"}
                    </button>
                  </div>
                </form>
              </article>
            ))}
          <h3>Request history</h3>
          <CSV rows={requests} name="requests" />
          <p>
            {requests.filter((r) => r.status === "approved").length} approved ·{" "}
            {requests.filter((r) => r.status === "declined").length} declined
          </p>
        </>
      )}
      {tab === "Calendar" && (
        <>
          <ManualBooking
            customers={customers}
            courts={data.courts}
            save={save}
          />
          <Calendar
            lessons={lessons}
            courts={data.courts}
            customer={customer}
            act={act}
            busy={busy}
          />
        </>
      )}
      {tab === "Customers" && (
        <>
          {customers.map((c) => (
            <details className="admin-card" key={c.id}>
              <summary>
                {c.name} · {c.email}
              </summary>
              <p>
                {c.phone} · Referral: {c.referral || "Not specified"}
              </p>
              <p>
                {requests.filter((r) => r.customer_id === c.id).length} requests
                · {lessons.filter((l) => l.customer_id === c.id).length} lessons
              </p>
              <p>
                Packages:{" "}
                {purchases
                  .filter((p) => p.customer_id === c.id)
                  .map((p) => `${p.remaining}/${p.total_lessons} lessons`)
                  .join(", ") || "None"}
              </p>
              <Editor table="customers" row={c} save={save} />
              <button
                className="small-button"
                onClick={() =>
                  act("block", {
                    id: c.id,
                    value: !data.blocked_customers.some(
                      (x: Row) => x.customer_id === c.id,
                    ),
                    reason: "Manually managed by coach",
                  })
                }
              >
                {data.blocked_customers.some((x: Row) => x.customer_id === c.id)
                  ? "Unblock customer"
                  : "Block new requests"}
              </button>
            </details>
          ))}
          <CSV rows={customers} name="customers" />
        </>
      )}
      {tab === "Packages" && (
        <>
          <h3>Create a package purchase</h3>
          <form
            className="admin-card"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act("purchase", {
                customer_id: f.get("customer_id"),
                package_id: f.get("package_id"),
                participants: Number(f.get("participants")),
              });
            }}
          >
            <div className="form-grid">
              <label className="field">
                Customer
                <select required name="customer_id">
                  <option value="">Choose</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Package
                <select required name="package_id">
                  {data.packages
                    .filter((p: Row) => p.enabled)
                    .map((p: Row) => (
                      <option key={p.id} value={p.id}>
                        {p.lesson_type} · {p.lessons} lessons · {money(p.cents)}{" "}
                        / participant
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                Participants
                <input
                  name="participants"
                  type="number"
                  min={1}
                  max={4}
                  defaultValue={1}
                  required
                />
              </label>
            </div>
            <button className="button" disabled={busy}>
              Create purchase record
            </button>
          </form>
          {purchases.map((p) => (
            <article className="admin-card" key={p.id}>
              <h3>
                {customer(p.customer_id)?.name} · {p.lesson_type}
              </h3>
              <p>
                {p.remaining} of {p.total_lessons} lessons remaining ·{" "}
                {money(p.cents)} total · {money(balance(p, "purchase_id"))}{" "}
                received
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  act("adjust_package", {
                    id: p.id,
                    delta: Number(f.get("delta")),
                    reason: f.get("reason"),
                  });
                }}
              >
                <div className="form-grid">
                  <label className="field">
                    Balance adjustment (+ / − lessons)
                    <input name="delta" type="number" required />
                  </label>
                  <label className="field">
                    Reason for audit trail
                    <input name="reason" minLength={5} required />
                  </label>
                </div>
                <button className="small-button" disabled={busy}>
                  Record correction
                </button>
              </form>
            </article>
          ))}
          <CSV rows={data.package_ledger} name="package-ledger" />
        </>
      )}
      {tab === "Revenue" && (
        <>
          <div className="notice">
            Record money actually received. Refunds use a negative amount. Never
            collect card information. Verify business Venmo eligibility before
            use.
          </div>
          <PaymentForm
            lessons={lessons}
            purchases={purchases}
            customer={customer}
            save={save}
          />
          <h3>Balances</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Record</th>
                  <th>Total</th>
                  <th>Collected</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ...lessons
                    .filter((l) => !l.package_purchase_id)
                    .map((l) => ({ ...l, kind: "lesson_id" })),
                  ...purchases.map((p) => ({ ...p, kind: "purchase_id" })),
                ].map((r: Row) => {
                  const paid = balance(r, r.kind);
                  const refunded = payments.some(
                    (p) => p[r.kind] === r.id && p.cents < 0,
                  );
                  return (
                    <tr key={r.id}>
                      <td>{customer(r.customer_id)?.name}</td>
                      <td>
                        {r.kind === "lesson_id" ? "Lesson" : "Package"}
                        <small>{r.status || ""}</small>
                      </td>
                      <td>{money(r.cents)}</td>
                      <td>{money(paid)}</td>
                      <td>
                        {paid >= r.cents
                          ? "Paid"
                          : paid > 0
                            ? "Partially paid"
                            : refunded
                              ? "Refunded"
                              : customer(r.customer_id)?.deposit_required
                                ? "Deposit requested"
                                : "Unpaid"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <CSV rows={payments} name="payments" />
          <CSV rows={lessons} name="lessons" />
          <h3>Collected by lesson type</h3>
          {["private", "group"].map((t) => (
            <p key={t}>
              {t}:{" "}
              {money(
                payments
                  .filter(
                    (p) =>
                      (
                        lessons.find((l) => l.id === p.lesson_id) ||
                        purchases.find((x) => x.id === p.purchase_id)
                      )?.lesson_type === t,
                  )
                  .reduce((s, p) => s + p.cents, 0),
              )}
            </p>
          ))}
        </>
      )}
      {tab === "Weather" && (
        <>
          <h3>Weather-affected lessons</h3>
          <p>
            Mark selected lessons as weather canceled. Package balances are
            preserved. Check that the customer receives the weather notice;
            contact them directly if delivery fails.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              for (const id of f.getAll("lesson")) {
                try {
                  await save("weather", { id });
                } catch {
                  break;
                }
              }
            }}
          >
            {lessons
              .filter((l) => l.status === "approved")
              .map((l) => (
                <label className="checkbox" key={l.id}>
                  <input type="checkbox" name="lesson" value={l.id} />
                  {localDate(l.starts_at)} · {customer(l.customer_id)?.name}
                </label>
              ))}
            <button className="button" disabled={busy}>
              Mark selected lessons
            </button>
          </form>
          <p>Reschedule canceled lessons in Calendar.</p>
        </>
      )}
      {tab === "Reviews" && (
        <>
          {data.reviews.length === 0 && (
            <p>
              No customer reviews yet. The public review section remains hidden.
            </p>
          )}
          {data.reviews.map((r: Row) => (
            <article className="admin-card" key={r.id}>
              <h3>{r.display_name}</h3>
              <p>{r.body}</p>
              <p>Publication consent: {r.consent ? "Yes" : "No"}</p>
              <Editor table="reviews" row={r} save={save} />
            </article>
          ))}
        </>
      )}
      {tab === "Settings" && (
        <>
          <label className="field">
            Manage
            <select
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setNewEntry(false);
              }}
            >
              {Object.entries(labels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {templates[section] && (
            <button className="small-button" onClick={() => setNewEntry(true)}>
              Add entry
            </button>
          )}
          {newEntry && (
            <Editor
              key={`${section}-new`}
              table={section}
              row={templates[section]}
              save={save}
            />
          )}
          <div className="status">
            {data[section].map((row: Row) => (
              <div key={`${section}-${row.id}`}>
                <Editor table={section} row={row} save={save} />
                {section === "blocked_dates" && (
                  <button
                    className="small-button"
                    onClick={() => act("remove_block", { id: row.id })}
                  >
                    Remove block
                  </button>
                )}
              </div>
            ))}
          </div>
          <details>
            <summary>Audit trail</summary>
            <CSV rows={data.audit_records} name="audit" />
            <p>{data.audit_records.length} records loaded (up to 1,000).</p>
          </details>
        </>
      )}
      {tab === "Referrals" && (
        <>
          <h3>Share a little court time.</h3>
          <p>
            Share your published lesson link with friends and families. Only
            generate a referral QR code after your permanent site URL is
            configured.
          </p>
          <ReferralQR />
          <h3>Interest list</h3>
          {data.interests.map((r: Row) => (
            <article className="admin-card" key={r.id}>
              <strong>{customer(r.customer_id)?.name}</strong>
              <p>
                {customer(r.customer_id)?.email}
                <br />
                {r.message}
              </p>
            </article>
          ))}
          <CSV rows={data.interests} name="interest" />
        </>
      )}
    </main>
  );
}
function PaymentForm({
  lessons,
  purchases,
  customer,
  save,
}: {
  lessons: Row[];
  purchases: Row[];
  customer: (id: string) => Row | undefined;
  save: (a: string, p: Row) => Promise<void>;
}) {
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="admin-card"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const [kind, id] = String(f.get("target")).split(":");
        setBusy(true);
        try {
          await save("payment", {
            [kind]: id,
            cents: Math.round(Number(f.get("amount")) * 100),
            method: f.get("method"),
            note: f.get("note"),
            idempotency_key: key,
          });
          setKey(crypto.randomUUID());
          form.reset();
        } catch {
          /* Parent displays error; retain idempotency key for safe retry. */
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Record payment / refund</h3>
      <label className="field">
        Lesson or package
        <select name="target" required>
          <option value="">Choose record</option>
          {lessons
            .filter((l) => !l.package_purchase_id)
            .map((l) => (
              <option key={l.id} value={`lesson_id:${l.id}`}>
                {customer(l.customer_id)?.name} · {localDate(l.starts_at)}
              </option>
            ))}
          {purchases.map((p) => (
            <option key={p.id} value={`purchase_id:${p.id}`}>
              {customer(p.customer_id)?.name} · package {p.id.slice(0, 8)}
            </option>
          ))}
        </select>
      </label>
      <div className="form-grid">
        <label className="field">
          Amount in dollars (negative for refund)
          <input name="amount" type="number" step="0.01" required />
        </label>
        <label className="field">
          Method
          <select name="method">
            <option value="cash">Cash</option>
            <option value="venmo">Verified business Venmo</option>
          </select>
        </label>
      </div>
      <label className="field">
        Note
        <input name="note" maxLength={500} />
      </label>
      <button className="button" disabled={busy}>
        Record payment
      </button>
    </form>
  );
}
function Calendar({
  lessons,
  courts,
  customer,
  act,
  busy,
}: {
  lessons: Row[];
  courts: Row[];
  customer: (id: string) => Row | undefined;
  act: (a: string, p: Row) => void;
  busy: boolean;
}) {
  const [view, setView] = useState("week");
  const [date, setDate] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }),
  );
  const [court, setCourt] = useState("");
  const [type, setType] = useState("");
  const start = new Date(`${date}T12:00:00Z`);
  if (view === "month") start.setUTCDate(1);
  const days = Array.from(
    {
      length:
        view === "day"
          ? 1
          : view === "week"
            ? 7
            : new Date(
                start.getUTCFullYear(),
                start.getUTCMonth() + 1,
                0,
              ).getUTCDate(),
    },
    (_, i) => {
      const d = new Date(start);
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    },
  );
  const filtered = lessons.filter(
    (l) =>
      (!court || l.court_id === court) && (!type || l.lesson_type === type),
  );
  return (
    <>
      <div className="form-grid">
        <label className="field">
          View
          <select value={view} onChange={(e) => setView(e.target.value)}>
            {["day", "week", "month"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Starting date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="field">
          Court
          <select value={court} onChange={(e) => setCourt(e.target.value)}>
            <option value="">All courts</option>
            {courts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Lesson type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All lessons</option>
            <option value="private">Private</option>
            <option value="group">Group</option>
          </select>
        </label>
      </div>
      <div className="calendar-days">
        {days.map((d) => (
          <div className="calendar-day" key={d}>
            <strong>{d}</strong>
            {filtered
              .filter(
                (l) =>
                  new Date(l.starts_at).toLocaleDateString("en-CA", {
                    timeZone: "America/Los_Angeles",
                  }) === d,
              )
              .map((l) => (
                <a
                  className="calendar-event"
                  href={`#lesson-${l.id}`}
                  key={l.id}
                >
                  {localDate(l.starts_at)}
                  <br />
                  {customer(l.customer_id)?.name} · {l.status}
                </a>
              ))}
          </div>
        ))}
      </div>
      <h3 className="status">Manage lessons</h3>
      {filtered
        .filter((l) => l.status !== "completed")
        .map((l) => (
          <details className="admin-card" key={l.id} id={`lesson-${l.id}`}>
            <summary>
              {localDate(l.starts_at)} · {customer(l.customer_id)?.name} ·{" "}
              {l.status}
            </summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                act("reschedule", {
                  id: l.id,
                  local_time: f.get("time"),
                  court_id: f.get("court"),
                });
              }}
            >
              <label className="field">
                New time (Pacific)
                <input type="datetime-local" required name="time" />
              </label>
              <label className="field">
                Court
                <select name="court" defaultValue={l.court_id}>
                  {courts
                    .filter((c) => c.approved && c.enabled && !c.closed)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="admin-actions">
                <button className="small-button" disabled={busy}>
                  Reschedule
                </button>
                {l.status === "approved" && (
                  <>
                    <button
                      type="button"
                      className="small-button"
                      disabled={busy}
                      onClick={() => act("complete", { id: l.id })}
                    >
                      Mark completed
                    </button>
                    <button
                      type="button"
                      className="small-button"
                      disabled={busy}
                      onClick={() => act("cancel", { id: l.id })}
                    >
                      Cancel lesson
                    </button>
                  </>
                )}
              </div>
            </form>
          </details>
        ))}
    </>
  );
}
function ReferralQR() {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const url = import.meta.env.VITE_SITE_URL;
  return (
    <>
      {url ? (
        <>
          <p>{url}/lessons</p>
          <button
            className="button"
            onClick={async () => {
              try {
                const QR = await import("qrcode");
                setImage(
                  await QR.toDataURL(`${url}/lessons`, {
                    width: 600,
                    margin: 3,
                  }),
                );
              } catch {
                setError("Unable to generate QR code.");
              }
            }}
          >
            Generate referral QR
          </button>
          {image && (
            <div>
              <img
                className="qr"
                src={image}
                alt="QR code linking to the lessons page"
              />
              <a
                className="text-link"
                href={image}
                download="hudson-tennis-referral.png"
              >
                Download printable QR
              </a>
            </div>
          )}
        </>
      ) : (
        <p className="notice">
          Set VITE_SITE_URL to your published HTTPS address first.
        </p>
      )}
      <p role="alert">{error}</p>
    </>
  );
}

function ManualBooking({
  customers,
  courts,
  save,
}: {
  customers: Row[];
  courts: Row[];
  save: (a: string, p: Row) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <details className="admin-card">
      <summary>Create manual appointment</summary>
      <p>
        For an existing, email-verified customer. New customers must verify
        their email first. This appointment uses the same approval, price,
        court, and availability checks.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const f = new FormData(e.currentTarget);
          const c = customers.find((c) => c.id === f.get("customer_id"));
          if (!c) {
            setBusy(false);
            return;
          }
          try {
            await save("manual", {
              customer_id: c.id,
              court_id: f.get("court_id"),
              purchase_id: null,
              request: {
                name: c.name,
                phone: c.phone,
                lesson_type: f.get("type"),
                duration: Number(f.get("duration")),
                participants: Number(f.get("participants")),
                preferred_local: f.get("time"),
                court_id: f.get("court_id"),
                package_id: null,
                adult_rackets: Number(f.get("adult")),
                junior_rackets: Number(f.get("junior")),
                level: "Beginner",
                goals: String(f.get("goals")),
                recurrence: "One time",
                recurrence_notes: "",
                referral: c.referral,
                guardian: true,
              },
            });
          } catch {
            /* dashboard displays error */
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <label className="field">
            Customer
            <select name="customer_id" required>
              <option value="">Choose customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Court
            <select name="court_id" required>
              <option value="">Choose approved court</option>
              {courts
                .filter((c) => c.approved && c.enabled && !c.closed)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            Time (Pacific)
            <input type="datetime-local" name="time" required />
          </label>
          <label className="field">
            Lesson type
            <select name="type">
              <option value="private">Private</option>
              <option value="group">Group</option>
            </select>
          </label>
          <label className="field">
            Duration (minutes)
            <input name="duration" type="number" defaultValue={60} required />
          </label>
          <label className="field">
            Participants
            <input
              name="participants"
              type="number"
              defaultValue={1}
              min={1}
              max={4}
              required
            />
          </label>
          <label className="field">
            Adult rackets
            <input
              name="adult"
              type="number"
              defaultValue={0}
              min={0}
              max={4}
            />
          </label>
          <label className="field">
            Junior rackets
            <input
              name="junior"
              type="number"
              defaultValue={0}
              min={0}
              max={4}
            />
          </label>
        </div>
        <label className="field">
          Goals / notes
          <input name="goals" maxLength={1000} />
        </label>
        <label className="checkbox">
          <input type="checkbox" required />I have the adult customer or
          guardian’s authorization to arrange this lesson.
        </label>
        <button className="button" disabled={busy}>
          Create confirmed appointment
        </button>
      </form>
    </details>
  );
}
