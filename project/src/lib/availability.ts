export type ReasonCode =
  | "AVAILABLE"
  | "OVERLAP"
  | "INVALID_DURATION"
  | "INVALID_TIME"
  | "PAST_TIME"
  | "EMPTY_INPUT";

export interface AvailabilityInput {
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
}

export interface AvailabilityResult {
  available: boolean;
  reasonCode: ReasonCode;
  message: string;
  conflictingBooking?: Booking;
}

export interface Booking {
  title: string;
  startMinutes: number; // minutes since midnight
  endMinutes: number;
}

export const ROOM_NAME = "Room A-101";

export const EXISTING_BOOKINGS: Booking[] = [
  { title: "Existing booking", startMinutes: 10 * 60, endMinutes: 11 * 60 },
  { title: "Existing booking", startMinutes: 14 * 60, endMinutes: 15 * 60 + 30 },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function isFiveMinuteStep(time: string): boolean {
  return /^[0-2]\d:[0-5]\d$/.test(time) && toMinutes(time) < 24 * 60;
}

export function checkAvailability(
  input: AvailabilityInput,
  now: Date = new Date(),
): AvailabilityResult {
  const { date, startTime, endTime } = input;

  if (!date || !startTime || !endTime) {
    return {
      available: false,
      reasonCode: "EMPTY_INPUT",
      message: "Please pick a date, a start time and an end time.",
    };
  }

  if (!DATE_RE.test(date) || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
    return {
      available: false,
      reasonCode: "EMPTY_INPUT",
      message: "Please pick a date, a start time and an end time.",
    };
  }

  if (
    !isFiveMinuteStep(startTime) ||
    !isFiveMinuteStep(endTime) ||
    toMinutes(endTime) <= toMinutes(startTime)
  ) {
    return {
      available: false,
      reasonCode: "INVALID_TIME",
      message: "End time must be later than the start time.",
    };
  }

  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  const duration = end - start;

  if (duration > 120) {
    return {
      available: false,
      reasonCode: "INVALID_DURATION",
      message: "Invalid duration. The booking duration must be between 1 and 120 minutes.",
    };
  }

  // The selected date at 00:00 in the user's local timezone.
  const selectedDay = new Date(`${date}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (selectedDay.getTime() < today.getTime()) {
    return {
      available: false,
      reasonCode: "PAST_TIME",
      message: "That date is in the past.",
    };
  }

  if (selectedDay.getTime() === today.getTime()) {
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (toMinutes(startTime) <= nowMinutes) {
      return {
        available: false,
        reasonCode: "PAST_TIME",
        message: "That start time is in the past.",
      };
    }
  }

  for (const booking of EXISTING_BOOKINGS) {
    const overlaps = start < booking.endMinutes && end > booking.startMinutes;
    if (overlaps) {
      const fmt = (mins: number) =>
        `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
      return {
        available: false,
        reasonCode: "OVERLAP",
        message: `${ROOM_NAME} is booked from ${fmt(booking.startMinutes)} to ${fmt(booking.endMinutes)}.`,
        conflictingBooking: booking,
      };
    }
  }

  return {
    available: true,
    reasonCode: "AVAILABLE",
    message: `${ROOM_NAME} is free from ${startTime} to ${endTime}.`,
  };
}
