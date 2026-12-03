import { describe, it, expect } from "vitest";
import { checkAvailability } from "@/lib/availability";

// A fixed "now" so date-in-the-past rules are tested deterministically.
const NOW = new Date("2026-06-15T12:00:00");

const futureDate = "2026-06-20";

describe("checkAvailability", () => {
  it("accepts a fully free slot", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "12:00", endTime: "13:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: true, reasonCode: "AVAILABLE" });
  });

  it("rejects a slot overlapping the 10:00-11:00 booking", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "10:30", endTime: "11:30" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "OVERLAP" });
  });

  it("rejects a slot overlapping the 14:00-15:30 booking", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "13:59", endTime: "14:01" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "OVERLAP" });
  });

  it("allows a slot ending exactly when a booking starts", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "09:00", endTime: "10:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: true, reasonCode: "AVAILABLE" });
  });

  it("allows a slot starting exactly when a booking ends", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "11:00", endTime: "12:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: true, reasonCode: "AVAILABLE" });
  });

  it("rejects empty input", () => {
    const r = checkAvailability({ date: "", startTime: "", endTime: "" }, NOW);
    expect(r).toMatchObject({ available: false, reasonCode: "EMPTY_INPUT" });
  });

  it("rejects an end time equal to the start time", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "09:00", endTime: "09:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "INVALID_TIME" });
  });

  it("rejects an end time earlier than the start time", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "12:00", endTime: "11:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "INVALID_TIME" });
  });

  it("rejects a zero-minute request", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "16:00", endTime: "16:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "INVALID_TIME" });
  });

  it("accepts exactly 120 minutes when the room is free", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "16:00", endTime: "18:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: true, reasonCode: "AVAILABLE" });
  });

  it("rejects 121 minutes with clear feedback", () => {
    const r = checkAvailability(
      { date: futureDate, startTime: "16:00", endTime: "18:01" },
      NOW,
    );
    expect(r).toMatchObject({
      available: false,
      reasonCode: "INVALID_DURATION",
      message: "Invalid duration. The booking duration must be between 1 and 120 minutes.",
    });
  });

  it("rejects a date in the past", () => {
    const r = checkAvailability(
      { date: "2026-06-01", startTime: "12:00", endTime: "13:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "PAST_TIME" });
  });

  it("rejects a start time in the past on today's date", () => {
    const r = checkAvailability(
      { date: "2026-06-15", startTime: "09:00", endTime: "10:00" },
      NOW,
    );
    expect(r).toMatchObject({ available: false, reasonCode: "PAST_TIME" });
  });
});
