import { useSearchParams } from "react-router-dom";
import {
  coachedGameplay,
  lessonNames,
  lessonTypes,
  playPreferences,
} from "./lesson-types";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { api, requestSchema, supabase } from "./lib";
import type { Row } from "./lib";
import { money } from "./content";
import { isSlotAvailable } from "./booking-window";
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
      {admin ? <h1>Private sign-in</h1> : <h2>Verify your email</h2>}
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
              await api("send_otp", { email, admin });
              setSent(true);
              setMessage("Check your email for a verification code.");
            }
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          {admin ? "Admin email" : "Adult or guardian email"}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            disabled={sent}
          />
        </label>
        {sent && (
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
        )}
        <button className="button" disabled={busy || !supabase}>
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
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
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
        setMessage("");
        try {
          await api("interest", {
            name: f.get("name"),
            email: f.get("email"),
            phone: f.get("phone"),
            message: f.get("message"),
            referral: f.get("referral"),
            guardian: f.get("guardian") === "on",
            website: f.get("website"),
          });
          setDone(true);
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="notice">
        Interest registration only; no payment or appointment reservation.
      </div>
      <div className="form-grid">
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
          Adult or guardian email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
          />
        </label>
        <label className="field">
          Phone (optional)
          <input type="tel" name="phone" maxLength={30} autoComplete="tel" />
        </label>
        <label className="field">
          How did you hear about us? (optional)
          <input name="referral" maxLength={200} />
        </label>
      </div>
      <label className="field">
        Tell us what you’re interested in
        <textarea
          name="message"
          maxLength={1000}
          placeholder="Private lessons, siblings learning together, your goals…"
        />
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
      <button className="button" disabled={busy}>
        {busy ? "Submitting…" : "Register interest"}
      </button>
      <p role="alert">{message}</p>
    </form>
  );
}
const timeSlots = Array.from({ length: 28 }, (_, i) => {
  const totalMinutes = 7 * 60 + i * 30;
  const hour24 = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const value = `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 || 12;
  return {
    value,
    label: `${hour12}:${String(minute).padStart(2, "0")} ${period}`,
  };
});
function nextDay(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
export function Booking({ catalog }: { catalog: Row }) {
  const [params] = useSearchParams();
  const [type, setType] = useState(
    () => lessonTypes.find((item) => item === params.get("type")) ?? "private",
  );
  const [duration, setDuration] = useState(60);
  const [participants, setParticipants] = useState(type === "group" ? 2 : 1);
  const [packageId, setPackageId] = useState("");
  const [courtId, setCourtId] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [submittedSummary, setSubmittedSummary] = useState<{
    session: string;
    when: string;
    location: string;
    emailSent: boolean;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const earliestLocal = catalog.booking_window?.earliest_local as
    | string
    | undefined;
  const latestLocal = catalog.booking_window?.latest_local as
    | string
    | undefined;
  const minDate = earliestLocal
    ? earliestLocal.slice(11, 16) > "20:30"
      ? nextDay(earliestLocal.slice(0, 10))
      : earliestLocal.slice(0, 10)
    : undefined;
  const maxDate = latestLocal?.slice(0, 10);
  const prices: Row[] = catalog.pricing || [];
  const packages: Row[] = catalog.packages || [];
  const options = prices.filter((p) => p.lesson_type === type);
  const selected = options.find((p) => p.duration === duration) ?? options[0];
  const selectedDuration = selected?.duration ?? 60;
  const offers = packages.filter(
    (p) => p.lesson_type === type && selectedDuration === 60,
  );
  const pack = offers.find((p) => p.id === packageId);
  const isSlotAllowed = (
    dateStr: string,
    slot: string,
    dur = selectedDuration,
    court = courtId,
  ) =>
    isSlotAvailable({
      dateStr,
      slot,
      durationMinutes: dur,
      earliestLocal,
      latestLocal,
      courtId: court,
      courts: catalog.courts,
      availability: catalog.availability,
      blockedRanges: catalog.blocked_ranges,
      busyRanges: catalog.busy_ranges,
      bufferMinutes: catalog.buffer_minutes,
      maxDailyMinutes: catalog.max_daily_minutes,
      dailyMinutes: catalog.daily_minutes,
    });
  const anySlotOnDate =
    !preferredDate || timeSlots.some((s) => isSlotAllowed(preferredDate, s.value));
  if (done)
    return (
      <div className="notice success" role="status">
        <p style={{ marginBottom: 8 }}>
          <strong>
            Your request is pending Hudson’s approval. Your preferred time is
            not reserved. We’ll contact you with the next steps; no payment is
            due yet.
          </strong>
        </p>
        {submittedSummary && (
          <p className="small" style={{ marginBottom: 8 }}>
            {submittedSummary.session} · {submittedSummary.when} (Pacific) ·{" "}
            {submittedSummary.location}
          </p>
        )}
        <p className="small" style={{ marginBottom: 0 }}>
          {submittedSummary?.emailSent === false
            ? "We saved your request, though our confirmation email could not be sent right away. "
            : "A confirmation email has been sent—if you don’t see it within a few minutes, check your Spam/Junk folder. "}
          {catalog.content?.email || catalog.content?.phone
            ? `Questions? Contact ${[catalog.content?.email, catalog.content?.phone].filter(Boolean).join(" or ")}.`
            : ""}
        </p>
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
            email: f.get("email"),
            phone: f.get("phone"),
            lesson_type: type,
            duration: selectedDuration,
            participants,
            preferred_local: f.get("preferred_local"),
            court_id: courtId || null,
            package_id: pack?.id ?? null,
            play_preference: f.get("play_preference") || undefined,
            level: f.get("level"),
            goals: f.get("goals"),
            adult_rackets: Number(f.get("adult_rackets")),
            junior_rackets: Number(f.get("junior_rackets")),
            recurrence: f.get("recurrence"),
            recurrence_notes: f.get("recurrence_notes"),
            referral: f.get("referral"),
            guardian: f.get("guardian") === "on",
          });
          const res = await api("request", {
            ...data,
            website: f.get("website"),
          });
          const courtName =
            (catalog.courts || []).find((c: Row) => c.id === courtId)?.name ||
            "Hudson will recommend a court";
          const slotLabel =
            timeSlots.find((s) => s.value === preferredTime)?.label ||
            preferredTime;
          setSubmittedSummary({
            session: `${lessonNames[type]} · ${selectedDuration} min${pack ? ` (${pack.lessons}-lesson package)` : ""}`,
            when: `${preferredDate} at ${slotLabel}`,
            location: courtName,
            emailSent: res?.email_sent !== false,
          });
          setDone(true);
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="notice">
        All times are Pacific Time (America/Los_Angeles). Requests do not
        reserve appointments.
      </div>
      <section className="form-section">
        <h2>01 / Your lesson</h2>
        <div className="form-grid">
          <label className="field">
            Lesson type
            <select
              value={type}
              onChange={(e) => {
                const next = lessonTypes.find(
                  (item) => item === e.target.value,
                );
                if (!next) return;
                setType(next);
                setParticipants(next === "group" ? 2 : 1);
                setPackageId("");
              }}
            >
              {lessonTypes.map((item) => (
                <option
                  key={item}
                  value={item}
                  disabled={!prices.some((p) => p.lesson_type === item)}
                >
                  {lessonNames[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Duration
            <select
              value={selectedDuration}
              onChange={(e) => {
                const nextDur = Number(e.target.value);
                setDuration(nextDur);
                setPackageId("");
                if (
                  preferredDate &&
                  preferredTime &&
                  !isSlotAllowed(preferredDate, preferredTime, nextDur, courtId)
                ) {
                  setPreferredTime("");
                }
              }}
            >
              {options.map((p) => (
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
              {(type === "group" ? [2, 3, 4] : [1]).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {offers.length > 0 && (
            <label className="field">
              Single lesson or package
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
              >
                <option value="">Individual lesson</option>
                {offers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.lessons} lessons · {money(p.cents)}
                    {type === "group" ? " / player" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {selectedDuration === 90 && type !== "play" && (
          <p className="small">{coachedGameplay}</p>
        )}
        <div className="estimate-bar" aria-live="polite">
          <span>
            {selected
              ? "Estimated total:"
              : "Price unavailable for this option."}{" "}
            {selected && (
              <strong>
                {money((pack?.cents ?? selected.cents) * participants)}
              </strong>
            )}
            {pack && ` for ${pack.lessons} lessons`}
            {type === "group" &&
              selected &&
              ` (${money(pack?.cents ?? selected.cents)} per player × ${participants})`}
          </span>
          <small>
            {pack
              ? "No payment is due with this request. Hudson will confirm full payment by Cash or Venmo before booking your first package lesson."
              : "No payment is due with this request."}
          </small>
        </div>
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
            Preferred date (Pacific)
            <input
              name="preferred_date"
              type="date"
              required
              value={preferredDate}
              onChange={(e) => {
                const nextDate = e.target.value;
                setPreferredDate(nextDate);
                if (preferredTime && !isSlotAllowed(nextDate, preferredTime)) {
                  setPreferredTime("");
                }
              }}
              min={minDate}
              max={maxDate}
              aria-describedby={
                catalog.booking_window ? "booking-window" : undefined
              }
            />
          </label>
          <label className="field">
            Preferred time (Pacific)
            <select
              name="preferred_time"
              required
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              aria-describedby={
                catalog.booking_window ? "booking-window" : undefined
              }
            >
              <option value="">Select a 30-minute time</option>
              {timeSlots.map((slot) => (
                <option
                  key={slot.value}
                  value={slot.value}
                  disabled={!isSlotAllowed(preferredDate, slot.value)}
                >
                  {slot.label}
                </option>
              ))}
            </select>
          </label>
          <input
            type="hidden"
            name="preferred_local"
            value={
              preferredDate && preferredTime
                ? `${preferredDate}T${preferredTime}`
                : ""
            }
          />
          <label className="field">
            Preferred location
            <select
              name="court_id"
              value={courtId}
              onChange={(e) => {
                const nextCourt = e.target.value;
                setCourtId(nextCourt);
                if (
                  preferredDate &&
                  preferredTime &&
                  !isSlotAllowed(
                    preferredDate,
                    preferredTime,
                    selectedDuration,
                    nextCourt,
                  )
                ) {
                  setPreferredTime("");
                }
              }}
            >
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
        </div>
        <label className="field">
          Recurring schedule details (optional)
          <input name="recurrence_notes" maxLength={500} />
        </label>
        <p className="small">
          {!anySlotOnDate
            ? `No 30-minute slots are open on ${preferredDate} for a ${selectedDuration}-minute session. Please choose another date.`
            : "Unavailable times are disabled based on Hudson’s schedule and your lesson length. Recurring requests require review."}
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
            Adult / guardian email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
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
        {type === "play" && (
          <label className="field">
            What would you like to play? (optional)
            <select name="play_preference" defaultValue="">
              <option value="">Decide on court</option>
              {playPreferences.map((preference) => (
                <option key={preference}>{preference}</option>
              ))}
            </select>
          </label>
        )}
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
          participant booking for myself, or I am the parent or legal guardian
          and give permission for the minor to participate. I agree to be
          contacted about this request.
        </label>
        <p className="small submit-note">
          No payment is due when submitting. Hudson personally reviews your
          request and confirms your court and time by email.
        </p>
        <button className="button" disabled={busy || !selected}>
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
          });
          setMessage("Thank you. Your review has been submitted for approval.");
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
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
      <button className="button" disabled={busy}>
        Submit review
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
