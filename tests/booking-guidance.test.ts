import { describe, it, expect } from "vitest";
import { requestError } from "../functions/request-error";
import { bookingWindow } from "../src/booking-window";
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
});
