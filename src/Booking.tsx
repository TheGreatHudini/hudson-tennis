import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { api, requestSchema, supabase } from "./lib";
import type { Row } from "./lib";
import { money } from "./content";
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Row) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
  }
}
export function Turnstile({
  onToken,
  nonce = 0,
}: {
  onToken: (token: string) => void;
  nonce?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  useEffect(() => {
    cb.current = onToken;
  }, [onToken]);
  useEffect(() => {
    const key = import.meta.env.VITE_TURNSTILE_SITE_KEY;
    if (!key) return;
    let id: string | undefined;
    let canceled = false;
    const render = () => {
      if (!canceled && ref.current && window.turnstile)
        id = window.turnstile.render(ref.current, {
          sitekey: key,
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(""),
          "error-callback": () => cb.current(""),
        });
    };
    let script = document.querySelector<HTMLScriptElement>("#turnstile-script");
    if (window.turnstile) render();
    else {
      if (!script) {
        script = document.createElement("script");
        script.id = "turnstile-script";
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        document.head.append(script);
      }
      script.addEventListener("load", render);
    }
    return () => {
      canceled = true;
      script?.removeEventListener("load", render);
      if (id) window.turnstile?.remove(id);
    };
  }, [nonce]);
  return (
    <div ref={ref}>
      {!import.meta.env.VITE_TURNSTILE_SITE_KEY && (
        <p className="notice">
          Online requests are being set up. Please check back soon.
        </p>
      )}
    </div>
  );
}
export function Auth({
  admin = false,
  onSession,
}: {
  admin?: boolean;
  onSession: (s: Session | null) => void;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [token, setToken] = useState("");
  const [nonce, setNonce] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => onSession(data.session));
    const s = supabase?.auth.onAuthStateChange((_event, session) =>
      onSession(session),
    );
    return () => s?.data.subscription.unsubscribe();
  }, [onSession]);
  return (
    <div className="auth-box">
      <h2>{admin ? "Private sign-in" : "Verify your email"}</h2>
      <p>We’ll send a one-time code. No password to remember.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMessage("");
          try {
            if (!supabase)
              throw new Error("Email verification is not configured yet.");
            if (sent) {
              const { data, error } = await supabase.auth.verifyOtp({
                email,
                token: code,
                type: "email",
              });
              if (error) throw error;
              onSession(data.session);
            } else {
              const { error } = await supabase.auth.signInWithOtp({
                email,
                options: { shouldCreateUser: !admin, captchaToken: token },
              });
              if (error) throw error;
              setSent(true);
              setMessage("Check your email for a verification code.");
            }
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
            setToken("");
            setNonce((n) => n + 1);
          }
        }}
      >
        <label className="field">
          Adult or guardian email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            disabled={sent}
          />
        </label>
        {sent ? (
          <label className="field">
            Email verification code
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="one-time-code"
              inputMode="numeric"
            />
          </label>
        ) : (
          <Turnstile onToken={setToken} nonce={nonce} />
        )}
        <button
          className="button"
          disabled={busy || !supabase || (!sent && !token)}
        >
          {busy
            ? "Please wait…"
            : sent
              ? "Verify email"
              : "Send verification code"}
        </button>
        {sent && (
          <button
            type="button"
            className="small-button"
            onClick={() => setSent(false)}
          >
            Use another email / resend
          </button>
        )}
        <p role="status" className="status">
          {message}
        </p>
      </form>
    </div>
  );
}
export function Interest() {
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState("");
  const [nonce, setNonce] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (!session) return <Auth onSession={setSession} />;
  if (done)
    return (
      <div className="notice success" role="status">
        Your interest has been recorded. This is not a confirmed lesson, and no
        payment is due.
      </div>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        try {
          await api("interest", {
            name: f.get("name"),
            message: f.get("message"),
            referral: f.get("referral"),
            guardian: f.get("guardian") === "on",
            website: f.get("website"),
            turnstile: token,
          });
          setDone(true);
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
          setToken("");
          setNonce((n) => n + 1);
        }
      }}
    >
      <div className="notice">
        Verified as {session.user.email}. Interest registration only; no payment
        or appointment reservation.
      </div>
      <label className="field">
        Your name
        <input
          name="name"
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
        />
      </label>
      <label className="field">
        Tell us what you’re interested in
        <textarea
          name="message"
          maxLength={1000}
          placeholder="Private lessons, siblings learning together, your goals…"
        />
      </label>
      <label className="field">
        How did you hear about us? (optional)
        <input name="referral" maxLength={200} />
      </label>
      <label className="honeypot" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label className="checkbox">
        <input name="guardian" required type="checkbox" />I am an adult
        arranging my own lessons or a parent/legal guardian arranging lessons
        for a minor. I agree to be contacted about this request.
      </label>
      <Turnstile onToken={setToken} nonce={nonce} />
      <button className="button" disabled={busy || !token}>
        {busy ? "Submitting…" : "Register interest"}
      </button>
      <p role="alert">{message}</p>
    </form>
  );
}
export function Booking({ catalog }: { catalog: Row }) {
  const [session, setSession] = useState<Session | null>(null);
  const [type, setType] = useState("private");
  const [duration, setDuration] = useState(60);
  const [participants, setParticipants] = useState(1);
  const [packageId, setPackageId] = useState("");
  const [token, setToken] = useState("");
  const [nonce, setNonce] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const prices: Row[] = catalog.pricing || [];
  const packages: Row[] = catalog.packages || [];
  const selected = prices.find(
    (p) => p.lesson_type === type && p.duration === duration,
  );
  const pack = packages.find((p) => p.id === packageId);
  if (!session) return <Auth onSession={setSession} />;
  if (done)
    return (
      <div className="notice success" role="status">
        Your request is pending Hudson’s approval. Your preferred time is not
        reserved. We’ll contact you with the next steps; no payment is due yet.
      </div>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        const f = new FormData(e.currentTarget);
        try {
          const data = requestSchema.parse({
            name: f.get("name"),
            phone: f.get("phone"),
            lesson_type: type,
            duration,
            participants,
            preferred_local: f.get("preferred_local"),
            court_id: f.get("court_id") || null,
            package_id: packageId || null,
            level: f.get("level"),
            goals: f.get("goals"),
            adult_rackets: Number(f.get("adult_rackets")),
            junior_rackets: Number(f.get("junior_rackets")),
            recurrence: f.get("recurrence"),
            recurrence_notes: f.get("recurrence_notes"),
            referral: f.get("referral"),
            guardian: f.get("guardian") === "on",
          });
          await api("request", {
            ...data,
            turnstile: token,
            website: f.get("website"),
          });
          setDone(true);
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
          setToken("");
          setNonce((n) => n + 1);
        }
      }}
    >
      <div className="notice">
        Verified as {session.user.email}. All times are Pacific Time
        (America/Los_Angeles). Requests do not reserve appointments.
      </div>
      <section className="form-section">
        <h2>01 / Your lesson</h2>
        <div className="form-grid">
          <label className="field">
            Lesson type
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setParticipants(e.target.value === "private" ? 1 : 2);
                setPackageId("");
              }}
            >
              <option value="private">Private lesson</option>
              <option value="group">Small group / siblings / friends</option>
            </select>
          </label>
          <label className="field">
            Duration
            <select
              value={duration}
              onChange={(e) => {
                setDuration(Number(e.target.value));
                setPackageId("");
              }}
            >
              {prices
                .filter((p) => p.lesson_type === type)
                .map((p) => (
                  <option key={p.id} value={p.duration}>
                    {p.duration} minutes · {money(p.cents)}
                    {type === "group" ? " / player" : ""}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            Participants
            <select
              value={participants}
              onChange={(e) => setParticipants(Number(e.target.value))}
            >
              {(type === "private" ? [1] : [2, 3, 4]).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Single lesson or package
            <select
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
            >
              <option value="">Individual lesson</option>
              {packages
                .filter((p) => p.lesson_type === type && duration === 60)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.lessons} lessons · {money(p.cents)}
                    {type === "group" ? " / player" : ""}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <p>
          Estimated total:{" "}
          <strong>
            {money((pack?.cents || selected?.cents || 0) * participants)}
          </strong>
          {pack && ` for ${pack.lessons} lessons`}. Final details are confirmed
          before payment.
        </p>
      </section>
      <section className="form-section">
        <h2>02 / A time that works</h2>
        {catalog.booking_window && (
          <p className="notice" id="booking-window">
            Please request at least {catalog.booking_window.min_notice_hours}{" "}
            hours ahead and no more than{" "}
            {catalog.booking_window.max_advance_days} days in advance. All times
            are Pacific.
          </p>
        )}
        <div className="form-grid">
          <label className="field">
            Preferred date and time (Pacific)
            <input
              name="preferred_local"
              type="datetime-local"
              required
              min={catalog.booking_window?.earliest_local}
              max={catalog.booking_window?.latest_local}
              aria-describedby={
                catalog.booking_window ? "booking-window" : undefined
              }
            />
          </label>
          <label className="field">
            Preferred court
            <select name="court_id">
              <option value="">Hudson can recommend a court</option>
              {(catalog.courts || []).map((c: Row) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Schedule
            <select name="recurrence">
              {["One time", "Weekly", "Multiple per week", "Custom"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
          <label className="field">
            Recurring schedule details (optional)
            <input name="recurrence_notes" maxLength={500} />
          </label>
        </div>
        <p className="small">
          Recurring requests require review. We’ll agree each appointment with
          you.
        </p>
      </section>
      <section className="form-section">
        <h2>03 / A little about you</h2>
        <div className="form-grid">
          <label className="field">
            Adult / guardian name
            <input
              name="name"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
            />
          </label>
          <label className="field">
            Phone (optional)
            <input type="tel" name="phone" maxLength={30} autoComplete="tel" />
          </label>
          <label className="field">
            Experience level
            <select name="level">
              {["New to tennis", "Beginner", "Intermediate", "High school"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
          <label className="field">
            Referral source (optional)
            <input name="referral" maxLength={200} />
          </label>
        </div>
        <label className="field">
          What would you like to work on?
          <textarea
            name="goals"
            maxLength={1000}
            placeholder="Serving, confidence, match preparation… Please omit sensitive information about children."
          />
        </label>
        <div className="form-grid">
          {["adult", "junior"].map((size) => (
            <label className="field" key={size}>
              {size === "adult" ? "Adult" : "Junior"} rackets needed
              <input
                name={`${size}_rackets`}
                type="number"
                defaultValue={0}
                min={0}
                max={participants}
                required
              />
            </label>
          ))}
        </div>
        <label className="honeypot" aria-hidden="true">
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
        <label className="checkbox">
          <input name="guardian" type="checkbox" required />I am an adult
          participant or parent/legal guardian. I understand this is a request,
          agree to be contacted about it, and will complete final participation
          documents before lessons.
        </label>
        <Turnstile onToken={setToken} nonce={nonce} />
        <button className="button" disabled={busy || !token}>
          {busy ? "Submitting…" : "Submit lesson request"}
        </button>
        {message && (
          <p role="alert" className="notice error status">
            {message}
          </p>
        )}
      </section>
    </form>
  );
}

export function Review() {
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState("");
  const [nonce, setNonce] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!session) return <Auth onSession={setSession} />;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const f = new FormData(e.currentTarget);
        try {
          await api("review", {
            display_name: f.get("display_name"),
            body: f.get("body"),
            consent: f.get("consent") === "on",
            turnstile: token,
          });
          setMessage("Thank you. Your review has been submitted for approval.");
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
          setToken("");
          setNonce((n) => n + 1);
        }
      }}
    >
      <p>
        Reviews are available to customers after a completed lesson. Share only
        your own experience; please do not include children’s names or private
        details.
      </p>
      <label className="field">
        Public display name
        <input name="display_name" required maxLength={60} />
      </label>
      <label className="field">
        Your experience
        <textarea name="body" required minLength={10} maxLength={1500} />
      </label>
      <label className="checkbox">
        <input type="checkbox" name="consent" required />I consent to
        publication of this review and display name after review by Hudson.
      </label>
      <Turnstile onToken={setToken} nonce={nonce} />
      <button className="button" disabled={!token || busy}>
        Submit review
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
