export function bookingWindow(
  minHours: number,
  maxDays: number,
  now = Date.now(),
) {
  const local = (time: number) => {
    const parts = Object.fromEntries(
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
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  };
  return {
    min_notice_hours: minHours,
    max_advance_days: maxDays,
    // Round up so a minute-precision input does not offer a time already too early.
    earliest_local: local(
      Math.ceil((now + minHours * 3600000) / 60000) * 60000,
    ),
    latest_local: local(now + maxDays * 86400000),
  };
}
