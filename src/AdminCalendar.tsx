import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock3,
  MapPin,
  History,
} from "lucide-react";
import type { Row } from "./lib";
import { localDate } from "./lib";
const dayKey = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", {
    timeZone: "America/Los_Angeles",
  });
const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    timeZone: "America/Los_Angeles",
    hour: "numeric",
    minute: "2-digit",
  });
const statusLabel: Record<string, string> = {
  approved: "Booked",
  completed: "Completed",
  canceled: "Canceled",
  weather: "Canceled · weather",
};
export function Calendar({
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
  const [today] = useState(() => dayKey(new Date().toISOString()));
  const [view, setView] = useState("week");
  const [date, setDate] = useState(today);
  const [court, setCourt] = useState("");
  const [type, setType] = useState("");
  const [history, setHistory] = useState(false);
  const start = new Date(`${date}T12:00:00Z`);
  if (view === "month") start.setUTCDate(1);
  if (view === "week")
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const count =
    view === "day"
      ? 1
      : view === "week"
        ? 7
        : new Date(
            start.getUTCFullYear(),
            start.getUTCMonth() + 1,
            0,
          ).getUTCDate();
  const days = Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const matches = lessons.filter(
    (l) =>
      (!court || l.court_id === court) && (!type || l.lesson_type === type),
  );
  const active = matches
    .filter(
      (l) => l.status === "approved" && days.includes(dayKey(l.starts_at)),
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const archived = matches
    .filter((l) => ["canceled", "weather", "completed"].includes(l.status))
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const shown = history ? archived : active;
  const shift = (direction: number) => {
    const next = new Date(start);
    if (view === "month") next.setUTCMonth(next.getUTCMonth() + direction);
    else
      next.setUTCDate(
        next.getUTCDate() + direction * (view === "week" ? 7 : 1),
      );
    setDate(next.toISOString().slice(0, 10));
  };
  const heading = start.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <section className="schedule" aria-label="Lesson schedule">
      <div className="schedule-top">
        <div>
          <span className="eyebrow">
            A LITTLE ORGANIZATION. MORE COURT TIME.
          </span>
          <h2>Your schedule</h2>
          <p>Booked lessons only. Canceled lessons are saved in history.</p>
        </div>
        <div className="segmented">
          <button
            className={!history ? "selected" : ""}
            aria-pressed={!history}
            onClick={() => setHistory(false)}
          >
            <CalendarDays size={16} /> Schedule
          </button>
          <button
            className={history ? "selected" : ""}
            aria-pressed={history}
            onClick={() => setHistory(true)}
          >
            <History size={16} /> Lesson history
          </button>
        </div>
      </div>
      <div className="schedule-filters">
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
            <option value="">All lesson types</option>
            <option value="private">Private coaching</option>
            <option value="group">Small group</option>
          </select>
        </label>
      </div>
      {!history && (
        <div className="calendar-board">
          <div className="calendar-toolbar">
            <div className="calendar-controls">
              <button
                aria-label="Previous period"
                className="icon-button"
                onClick={() => shift(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <h3>{heading}</h3>
              <button
                aria-label="Next period"
                className="icon-button"
                onClick={() => shift(1)}
              >
                <ChevronRight size={18} />
              </button>
              <button className="small-button" onClick={() => setDate(today)}>
                Today
              </button>
            </div>
            <div className="segmented">
              {["day", "week", "month"].map((v) => (
                <button
                  key={v}
                  className={view === v ? "selected" : ""}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                >
                  {v[0].toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <label className="field date-jump">
            Jump to date
            <input
              type="date"
              value={date}
              required
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value);
              }}
            />
          </label>
          <div className={`calendar-grid ${view}`}>
            {view === "month" &&
              ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <span className="weekday-heading" key={d}>
                  {d}
                </span>
              ))}
            {view === "month" &&
              Array.from({ length: (start.getUTCDay() + 6) % 7 }, (_, i) => (
                <div
                  className="calendar-blank"
                  key={`blank-${i}`}
                  aria-hidden="true"
                />
              ))}
            {days.map((d) => (
              <div
                className={`schedule-day ${d === today ? "today" : ""}`}
                key={d}
              >
                <div className="day-label">
                  <span>
                    {new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
                  </span>
                  <strong>{Number(d.slice(-2))}</strong>
                </div>
                {active
                  .filter((l) => dayKey(l.starts_at) === d)
                  .map((l) => (
                    <a
                      className={`lesson-chip ${l.lesson_type}`}
                      href={`#lesson-${l.id}`}
                      key={l.id}
                      onClick={() => {
                        const el = document.getElementById(`lesson-${l.id}`);
                        if (el instanceof HTMLDetailsElement) el.open = true;
                      }}
                    >
                      <span>{timeLabel(l.starts_at)}</span>
                      <strong>
                        {customer(l.customer_id)?.name || "Player"}
                      </strong>
                      <small>
                        {l.lesson_type === "private"
                          ? "Private lesson"
                          : "Small group"}
                      </small>
                    </a>
                  ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="list-title">
        <h3>{history ? "Lesson history" : "Lessons in this view"}</h3>
        <span className="count-badge">{shown.length}</span>
      </div>
      {shown.length === 0 && (
        <div className="empty-state">
          <CalendarDays size={32} />
          <h3>
            {history
              ? "No lesson history yet"
              : "Room for a little more tennis"}
          </h3>
          <p>
            {history
              ? "Completed and canceled lessons will appear here. Nothing has been deleted."
              : "There are no booked lessons in this view. Try another date or review your lesson requests."}
          </p>
        </div>
      )}
      {shown.map((l) => (
        <details className="lesson-card" key={l.id} id={`lesson-${l.id}`}>
          <summary>
            <span className="lesson-avatar">
              {(customer(l.customer_id)?.name || "P").slice(0, 1).toUpperCase()}
            </span>
            <span className="lesson-summary">
              <strong>{customer(l.customer_id)?.name || "Player"}</strong>
              <span>
                <Clock3 size={14} />
                {localDate(l.starts_at)}
              </span>
            </span>
            <span className={`status-pill ${l.status}`}>
              {statusLabel[l.status] || l.status}
            </span>
          </summary>
          <div className="lesson-detail">
            <p>
              <MapPin size={15} />{" "}
              {courts.find((c) => c.id === l.court_id)?.name ||
                "Court to confirm"}{" "}
              · {l.lesson_type === "private" ? "Private lesson" : "Small group"}
            </p>
            {l.status !== "completed" && (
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
                <h4>
                  {history
                    ? "Book this lesson again"
                    : "Need to change the plan?"}
                </h4>
                <div className="form-grid">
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
                </div>
                <div className="admin-actions">
                  <button className="small-button" disabled={busy}>
                    {history ? "Book again" : "Reschedule"}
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
                        className="small-button danger-button"
                        disabled={busy}
                        onClick={() => act("cancel", { id: l.id })}
                      >
                        Cancel lesson
                      </button>
                    </>
                  )}
                </div>
              </form>
            )}
          </div>
        </details>
      ))}
    </section>
  );
}
