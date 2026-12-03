import type { ReasonCode } from "@/lib/availability";

export interface ExplanationRequest {
  roomLabel: string;
  date: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  reasonCode: ReasonCode;
}

export interface ExplanationResponse {
  explanation: string;
}

export type MockMode = "success" | "timeout" | "failure";

const MOCK_LATENCY_MS = 400;
const MAX_REQUEST_FIELD_LENGTH = 200;
const MAX_EXPLANATION_LENGTH = 300;

export class ExplanationError extends Error {
  constructor(
    public readonly kind:
      | "timeout"
      | "api_failure"
      | "malformed_response"
      | "bad_request",
  ) {
    super(kind);
  }
}

const WORDS: Record<ReasonCode, { available: string[]; unavailable: string[] }> =
  {
    AVAILABLE: {
      available: [
        "is free during that time, so you're welcome to book it",
        "has no bookings in that slot, so it's open for you",
      ],
      unavailable: [],
    },
    OVERLAP: {
      available: [],
      unavailable: [
        "already has a booking that overlaps that time, so it's taken",
        "is booked during part of that slot, so it's unavailable",
      ],
    },
    INVALID_DURATION: {
      available: [],
      unavailable: [
        "can't be booked because the requested duration is outside the allowed 1 to 120 minute range",
        "wasn't accepted because bookings must last between 1 and 120 minutes",
      ],
    },
    INVALID_TIME: {
      available: [],
      unavailable: [
        "can't be checked for those times because the end time isn't after the start time",
        "wasn't checked because the times entered aren't valid",
      ],
    },
    PAST_TIME: {
      available: [],
      unavailable: [
        "can't be checked because the date or start time is in the past",
        "wasn't checked because the requested time has already passed",
      ],
    },
    EMPTY_INPUT: {
      available: [],
      unavailable: [
        "can't be checked yet because some fields are still empty",
        "wasn't checked because the date or times are missing",
      ],
    },
  };

function pick<T>(items: T[], seed: number): T {
  return items[seed % items.length];
}

function buildFallbackExplanation(
  request: ExplanationRequest,
  kind: ExplanationError["kind"],
): string {
  if (kind === "bad_request") {
    return "An explanation cannot be generated because some required details are missing.";
  }

  const hasWhen =
    request.date.length > 0 &&
    request.startTime.length > 0 &&
    request.endTime.length > 0;
  const when = hasWhen
    ? ` on ${request.date} from ${request.startTime} to ${request.endTime}`
    : "";
  const status = request.isAvailable
    ? `${request.roomLabel} ${pick(WORDS[request.reasonCode].available, kind.length)}`
    : `${request.roomLabel} ${pick(WORDS[request.reasonCode].unavailable, kind.length)}`;

  if (kind === "timeout") {
    return `The explanation service timed out, but here is what we know: ${status}${when}. The availability result above is unaffected.`;
  }
  return `The explanation service is unavailable right now, but here is what we know: ${status}${when}. The availability result above is unaffected.`;
}

function validateRequest(request: ExplanationRequest): void {
  const fields: (keyof ExplanationRequest)[] = [
    "roomLabel",
    "date",
    "startTime",
    "endTime",
    "reasonCode",
  ];
  for (const field of fields) {
    const value = request[field];
    if (typeof value !== "string" || value.length === 0) {
      throw new ExplanationError("bad_request");
    }
    if (value.length > MAX_REQUEST_FIELD_LENGTH) {
      throw new ExplanationError("bad_request");
    }
  }
  if (typeof request.isAvailable !== "boolean") {
    throw new ExplanationError("bad_request");
  }
}

function validateAdapterResponse(data: unknown): ExplanationResponse {
  if (
    data === null ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    !("explanation" in data)
  ) {
    throw new ExplanationError("malformed_response");
  }

  const { explanation } = data as Record<string, unknown>;
  if (typeof explanation !== "string") {
    throw new ExplanationError("malformed_response");
  }
  if (explanation.length === 0 || explanation.length > MAX_EXPLANATION_LENGTH) {
    throw new ExplanationError("malformed_response");
  }

  const sentenceCount =
    explanation.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
  if (sentenceCount > 2) {
    throw new ExplanationError("malformed_response");
  }

  return { explanation };
}

function buildMockPayload(request: ExplanationRequest): string {
  const when = `${request.date} from ${request.startTime} to ${request.endTime}`;
  const words = WORDS[request.reasonCode];
  const phrase = request.isAvailable
    ? pick(words.available, when.length)
    : pick(words.unavailable, when.length);
  return `${request.roomLabel} ${phrase} on ${when}.`;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mock LLM adapter. Simulates a network call that can time out or fail.
 * The confirmed availability result is passed in as an immutable fact —
 * this function never changes or re-derives it.
 */
export async function explainAvailability(
  request: ExplanationRequest,
  mode: MockMode = "success",
): Promise<ExplanationResponse> {
  validateRequest(request);

  if (mode === "timeout") {
    await wait(MOCK_LATENCY_MS);
    throw new ExplanationError("timeout");
  }
  if (mode === "failure") {
    await wait(MOCK_LATENCY_MS);
    throw new ExplanationError("api_failure");
  }

  await wait(MOCK_LATENCY_MS);

  const rawPayload = JSON.stringify({
    explanation: buildMockPayload(request),
  });

  // The mock response is treated as untrusted data: parse and validate it.
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawPayload);
  } catch {
    throw new ExplanationError("malformed_response");
  }
  return validateAdapterResponse(parsed);
}

export { buildFallbackExplanation };
