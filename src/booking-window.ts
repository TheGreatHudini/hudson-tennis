const pacificParts = (time: number) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(time))
      .map((p) => [p.type, p.value]),
  );

export function formatPacificLocal(time: number) {
  const parts = pacificParts(time);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function pacificLocalToMs(localStr: string): number {
  const [datePart, timePart] = localStr.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [h, min] = timePart.split(":").map(Number);
  const target = Date.UTC(y, m - 1, d, h, min);
  const asUtc = (ms: number) => {
    const p = pacificParts(ms);
    return Date.UTC(
      Number(p.year),
      Number(p.month) - 1,
      Number(p.day),
      Number(p.hour),
      Number(p.minute),
    );
  };
  let result = target - (asUtc(target) - target);
  result = result - (asUtc(result) - target);
  return result;
}

export function addMinutesToSlot(slot: string, minutes: number): string | null {
  const [h, m] = slot.split(":").map(Number);
  const total = h * 60 + m + minutes;
  if (total >= 24 * 60) return null;
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export type AvailabilityRow = {
  weekday: number | null;
  override_date: string | null;
  start_time: string;
  end_time: string;
  enabled: boolean;
};

export type CourtAvailability = {
  id: string;
  hours?: Record<string, [string, string]> | null;
  season_start?: string | null;
  season_end?: string | null;
};

export type TimeRange = {
  starts_at: string;
  ends_at?: string;
  reserved_until?: string;
};

export function isSlotAvailable(params: {
  dateStr: string;
  slot: string;
  durationMinutes: number;
  earliestLocal?: string;
  latestLocal?: string;
  courtId?: string;
  courts?: CourtAvailability[];
  availability?: AvailabilityRow[];
  blockedRanges?: TimeRange[];
  busyRanges?: TimeRange[];
  bufferMinutes?: number;
  maxDailyMinutes?: number;
  dailyMinutes?: Record<string, number>;
}): boolean {
  const {
    dateStr,
    slot,
    durationMinutes,
    earliestLocal,
    latestLocal,
    courtId,
    courts,
    availability,
    blockedRanges,
    busyRanges,
    bufferMinutes = 0,
    maxDailyMinutes,
    dailyMinutes,
  } = params;
  if (!dateStr) return true;
  const endSlot = addMinutesToSlot(slot, durationMinutes);
  if (!endSlot) return false;
  const candidate = `${dateStr}T${slot}`;
  if (earliestLocal && candidate < earliestLocal) return false;
  if (latestLocal && candidate > latestLocal) return false;

  if (
    maxDailyMinutes !== undefined &&
    dailyMinutes &&
    (dailyMinutes[dateStr] ?? 0) + durationMinutes > maxDailyMinutes
  ) {
    return false;
  }

  const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay();

  if (Array.isArray(availability) && availability.length > 0) {
    const overrides = availability.filter((a) => a.override_date === dateStr);
    const rules =
      overrides.length > 0
        ? overrides
        : availability.filter((a) => a.weekday === dow);
    const fits = rules.some(
      (r) =>
        r.enabled &&
        r.start_time.slice(0, 5) <= slot &&
        r.end_time.slice(0, 5) >= endSlot,
    );
    if (!fits) return false;
  }

  if (Array.isArray(courts) && courts.some((c) => c.hours)) {
    const courtOk = (c: CourtAvailability) => {
      if (c.season_start && dateStr < c.season_start) return false;
      if (c.season_end && dateStr > c.season_end) return false;
      const h = c.hours?.[String(dow)];
      return (
        Array.isArray(h) &&
        h.length === 2 &&
        h[0].slice(0, 5) <= slot &&
        h[1].slice(0, 5) >= endSlot
      );
    };
    if (courtId) {
      const chosen = courts.find((c) => c.id === courtId);
      if (chosen && !courtOk(chosen)) return false;
    } else if (!courts.some(courtOk)) {
      return false;
    }
  }

  const startMs = pacificLocalToMs(candidate);
  const endWithBufferMs = startMs + (durationMinutes + bufferMinutes) * 60_000;

  if (Array.isArray(blockedRanges)) {
    for (const b of blockedRanges) {
      const bStart = Date.parse(b.starts_at);
      const bEnd = Date.parse(b.ends_at ?? b.starts_at);
      if (startMs < bEnd && endWithBufferMs > bStart) return false;
    }
  }

  if (Array.isArray(busyRanges)) {
    for (const l of busyRanges) {
      const lStart = Date.parse(l.starts_at);
      const lEnd = Date.parse(l.reserved_until ?? l.ends_at ?? l.starts_at);
      if (startMs < lEnd && endWithBufferMs > lStart) return false;
    }
  }

  return true;
}

export function bookingWindow(
  minHours: number,
  maxDays: number,
  now = Date.now(),
) {
  return {
    min_notice_hours: minHours,
    max_advance_days: maxDays,
    // Round up so a minute-precision input does not offer a time already too early.
    earliest_local: formatPacificLocal(
      Math.ceil((now + minHours * 3600000) / 60000) * 60000,
    ),
    latest_local: formatPacificLocal(now + maxDays * 86400000),
  };
}
