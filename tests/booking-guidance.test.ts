import { describe, it, expect } from "vitest";
import { requestError } from "../functions/request-error";
import { bookingWindow, isSlotAvailable, pacificLocalToMs } from "../src/booking-window";
describe("booking guidance", () => {
  it("explains duplicate requests without exposing database details", () => {
    const text = requestError({
      code: "23505",
      message: "duplicate key private_table",
    });
    expect(text).toContain("already have");
    expect(text).not.toContain("private_table");
  });
  it.each([
    ["Date is outside the booking window", "too soon"],
    ["Pending request limit reached", "waiting for approval"],
    ["Court is unavailable", "another court"],
    ["Lesson option is unavailable", "lesson length"],
    ["Package is unavailable", "package"],
    ["Invalid local time", "clocks change"],
  ])("explains %s", (message, expected) =>
    expect(requestError({ message })).toContain(expected),
  );
  it("does not expose unexpected database errors", () =>
    expect(
      requestError({ message: "secret_table private detail" }),
    ).not.toContain("secret_table"));
  it("uses Pacific time and rounds earliest time up to the next minute", () => {
    const w = bookingWindow(24, 60, Date.parse("2026-12-08T07:45:31Z"));
    expect(w.earliest_local).toBe("2026-12-08T23:46");
    expect(w.latest_local).toBe("2027-02-05T23:45");
  });
  it("formats midnight as 00 and handles daylight saving", () => {
    expect(
      bookingWindow(1, 1, Date.parse("2026-07-01T06:00:00Z")).earliest_local,
    ).toBe("2026-07-01T00:00");
    expect(
      bookingWindow(1, 1, Date.parse("2026-03-08T09:30:00Z")).earliest_local,
    ).toBe("2026-03-08T03:30");
  });
  it("converts Pacific local time across standard and daylight saving", () => {
    expect(new Date(pacificLocalToMs("2027-01-04T10:00")).toISOString()).toBe(
      "2027-01-04T18:00:00.000Z",
    );
    expect(new Date(pacificLocalToMs("2026-07-01T10:00")).toISOString()).toBe(
      "2026-07-01T17:00:00.000Z",
    );
  });
  it("blocks overlapping appointments, buffer windows, and sessions extending past court hours", () => {
    const base = {
      dateStr: "2027-01-04", // Monday (dow=1)
      earliestLocal: "2027-01-04T07:00",
      latestLocal: "2027-01-31T20:00",
      courtId: "c1",
      courts: [{ id: "c1", hours: { "1": ["09:00", "17:00"] as [string, string] } }],
      availability: [
        { weekday: 1, override_date: null, start_time: "09:00", end_time: "17:00", enabled: true },
      ],
      busyRanges: [
        {
          starts_at: "2027-01-04T19:00:00Z", // 11:00 AM Pacific
          reserved_until: "2027-01-04T20:15:00Z", // 12:15 PM Pacific
        },
      ],
      bufferMinutes: 15,
    };
    // 60-min at 10:00 ends at 11:00, plus 15-min buffer = 11:15 -> overlaps 11:00 busy start
    expect(isSlotAvailable({ ...base, slot: "10:00", durationMinutes: 60 })).toBe(false);
    // 60-min at 09:30 ends at 10:30, plus 15-min buffer = 10:45 -> clear
    expect(isSlotAvailable({ ...base, slot: "09:30", durationMinutes: 60 })).toBe(true);
    // 90-min at 09:30 ends at 11:00, plus 15-min buffer = 11:15 -> overlaps 11:00 busy start
    expect(isSlotAvailable({ ...base, slot: "09:30", durationMinutes: 90 })).toBe(false);
    // 90-min at 16:00 ends at 17:30 -> past 17:00 court close
    expect(isSlotAvailable({ ...base, slot: "16:00", durationMinutes: 90 })).toBe(false);
    // 60-min at 16:00 ends at 17:00 -> fits
    expect(isSlotAvailable({ ...base, slot: "16:00", durationMinutes: 60 })).toBe(true);
  });
});
