import { describe, it, expect } from "vitest";
import { checkAvailability } from "@/lib/availability";
import {
  ExplanationError,
  buildFallbackExplanation,
  explainAvailability,
  type ExplanationRequest,
} from "@/lib/explainer";

const NOW = new Date("2026-06-15T12:00:00");
const FUTURE_DATE = "2026-06-20";

const baseRequest: ExplanationRequest = {
  roomLabel: "Room A-101",
  date: FUTURE_DATE,
  startTime: "12:00",
  endTime: "13:00",
  isAvailable: true,
  reasonCode: "AVAILABLE",
};

async function expectExplanationError(
  promise: Promise<unknown>,
  kind: ExplanationError["kind"],
) {
  try {
    await promise;
    expect.fail(`expected ExplanationError with kind "${kind}"`);
  } catch (error) {
    expect(error).toBeInstanceOf(ExplanationError);
    expect((error as ExplanationError).kind).toBe(kind);
  }
}

describe("explainAvailability — success paths", () => {
  it("explains an available result", async () => {
    const response = await explainAvailability(baseRequest);
    expect(response.explanation).toContain("Room A-101");
    expect(response.explanation).toContain(FUTURE_DATE);
    expect(response.explanation).toContain("12:00");
    expect(response.explanation).toContain("13:00");
  });

  it("explains an overlap result using only supplied facts", async () => {
    const response = await explainAvailability({
      ...baseRequest,
      startTime: "10:30",
      endTime: "11:30",
      isAvailable: false,
      reasonCode: "OVERLAP",
    });
    expect(response.explanation).toContain("Room A-101");
    expect(response.explanation).not.toMatch(/\b\w+s\b.*projector/);
    // must not invent booking titles, organisers or anything else
    const confirmed = checkAvailability(
      { date: FUTURE_DATE, startTime: "10:30", endTime: "11:30" },
      NOW,
    );
    expect(confirmed.reasonCode).toBe("OVERLAP");
  });

  it("explains a blocked/invalid result", async () => {
    const response = await explainAvailability({
      ...baseRequest,
      startTime: "09:00",
      endTime: "08:00",
      isAvailable: false,
      reasonCode: "INVALID_TIME",
    });
    expect(response.explanation.length).toBeGreaterThan(0);
  });

  it("never exceeds two sentences", async () => {
    const response = await explainAvailability(baseRequest);
    const sentences = response.explanation
      .split(/[.!?]+/)
      .filter((s) => s.trim().length > 0);
    expect(sentences.length).toBeLessThanOrEqual(2);
  });

  it("explanation agrees with the confirmed availability result", async () => {
    const confirmed = checkAvailability(
      { date: FUTURE_DATE, startTime: "12:00", endTime: "13:00" },
      NOW,
    );
    expect(confirmed.available).toBe(true);
    const response = await explainAvailability({
      ...baseRequest,
      isAvailable: confirmed.available,
      reasonCode: confirmed.reasonCode,
    });
    expect(response.explanation).toContain("Room A-101");
  });
});

describe("explainAvailability — failure simulation", () => {
  it("falls back safely on timeout", async () => {
    await expectExplanationError(
      explainAvailability(baseRequest, "timeout"),
      "timeout",
    );
    const fallback = buildFallbackExplanation(baseRequest, "timeout");
    expect(fallback).toContain("timed out");
    expect(fallback).toContain("Room A-101");
    expect(fallback).toContain(FUTURE_DATE);
  });

  it("falls back safely on simulated API failure", async () => {
    await expectExplanationError(
      explainAvailability(baseRequest, "failure"),
      "api_failure",
    );
    const fallback = buildFallbackExplanation(baseRequest, "api_failure");
    expect(fallback).toContain("unavailable right now");
    expect(fallback).toContain("Room A-101");
    expect(fallback).not.toContain("undefined");
  });

  it("fallback never asserts a different availability status", () => {
    const fallback = buildFallbackExplanation(baseRequest, "timeout");
    expect(fallback).not.toContain("not available");
    expect(fallback).not.toContain("unavailable");
  });
});

describe("explainAvailability — validation", () => {
  it("rejects an empty roomLabel", async () => {
    await expectExplanationError(
      explainAvailability({ ...baseRequest, roomLabel: "" }),
      "bad_request",
    );
  });

  it("rejects an oversized field", async () => {
    await expectExplanationError(
      explainAvailability({ ...baseRequest, roomLabel: "x".repeat(300) }),
      "bad_request",
    );
  });

  it("rejects a non-boolean isAvailable", async () => {
    await expectExplanationError(
      explainAvailability({
        ...baseRequest,
        isAvailable: "yes" as unknown as boolean,
      }),
      "bad_request",
    );
  });

  it("uses a bad_request fallback for empty input, with no incomplete date/time text", async () => {
    const emptyRequest: ExplanationRequest = {
      roomLabel: "Room A-101",
      date: "",
      startTime: "",
      endTime: "",
      isAvailable: false,
      reasonCode: "EMPTY_INPUT",
    };
    await expectExplanationError(
      explainAvailability(emptyRequest),
      "bad_request",
    );
    const fallback = buildFallbackExplanation(emptyRequest, "bad_request");
    expect(fallback).toBe(
      "An explanation cannot be generated because some required details are missing.",
    );
    expect(fallback).not.toMatch(/on\s+from\s+to/);
    expect(fallback).not.toContain("unavailable right now");
  });

  it("timeout fallback omits the date/time clause when fields are empty", () => {
    const emptyRequest: ExplanationRequest = {
      roomLabel: "Room A-101",
      date: "",
      startTime: "",
      endTime: "",
      isAvailable: false,
      reasonCode: "EMPTY_INPUT",
    };
    const fallback = buildFallbackExplanation(emptyRequest, "timeout");
    expect(fallback).not.toMatch(/on\s+from\s+to/);
    expect(fallback).not.toMatch(/on\s+\./);
  });

  it("bad_request and malformed_response produce different correct messages", () => {
    const badRequest = buildFallbackExplanation(baseRequest, "bad_request");
    const malformed = buildFallbackExplanation(baseRequest, "malformed_response");
    expect(badRequest).toBe(
      "An explanation cannot be generated because some required details are missing.",
    );
    expect(malformed).toContain("unavailable right now");
    expect(badRequest).not.toBe(malformed);
    expect(badRequest).not.toContain("service");
  });

  it("timeout and failure fallbacks include the full date/time clause when fields are present", () => {
    for (const kind of ["timeout", "api_failure"] as const) {
      const fallback = buildFallbackExplanation(baseRequest, kind);
      expect(fallback).toContain(
        `on ${baseRequest.date} from ${baseRequest.startTime} to ${baseRequest.endTime}`,
      );
      expect(fallback).not.toMatch(/on\s+from\s+to/);
    }
  });
});
