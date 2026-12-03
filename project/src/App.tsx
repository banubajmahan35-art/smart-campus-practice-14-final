import { useState } from "react";
import {
  CalendarDays,
  Clock,
  DoorOpen,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import {
  ROOM_NAME,
  checkAvailability,
  type AvailabilityResult,
} from "@/lib/availability";
import {
  ExplanationError,
  buildFallbackExplanation,
  explainAvailability,
  type ExplanationRequest,
} from "@/lib/explainer";

const RESULT_STYLES: Record<
  string,
  { card: string; badge: string; dot: string }
> = {
  AVAILABLE: {
    card: "border-green-200 bg-green-50",
    badge: "bg-green-600 text-white",
    dot: "bg-green-600",
  },
  OVERLAP: {
    card: "border-red-200 bg-red-50",
    badge: "bg-red-600 text-white",
    dot: "bg-red-600",
  },
  INVALID_TIME: {
    card: "border-amber-200 bg-amber-50",
    badge: "bg-amber-500 text-white",
    dot: "bg-amber-500",
  },
  PAST_TIME: {
    card: "border-amber-200 bg-amber-50",
    badge: "bg-amber-500 text-white",
    dot: "bg-amber-500",
  },
  EMPTY_INPUT: {
    card: "border-amber-200 bg-amber-50",
    badge: "bg-amber-500 text-white",
    dot: "bg-amber-500",
  },
};

function App() {
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [result, setResult] = useState<AvailabilityResult | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  const handleCheck = () => {
    setResult(checkAvailability({ date, startTime, endTime }));
    setExplanation(null);
  };

  const handleExplain = async () => {
    if (!result) return;
    setExplaining(true);
    setExplanation(null);
    const request: ExplanationRequest = {
      roomLabel: ROOM_NAME,
      date,
      startTime,
      endTime,
      isAvailable: result.available,
      reasonCode: result.reasonCode,
    };
    try {
      const response = await explainAvailability(request);
      setExplanation(response.explanation);
    } catch (error) {
      const kind =
        error instanceof ExplanationError ? error.kind : "api_failure";
      setExplanation(buildFallbackExplanation(request, kind));
    } finally {
      setExplaining(false);
    }
  };

  const styles = result ? RESULT_STYLES[result.reasonCode] : null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-4 py-8 sm:py-12">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/25">
            <DoorOpen className="h-7 w-7 text-white" strokeWidth={2} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Smart Campus Room Availability
          </h1>
          <p className="mt-2 text-sm text-slate-500 sm:text-base">
            Check when a study room is free before you walk across campus.
          </p>
        </header>

        <main className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 rounded-xl bg-blue-50 px-4 py-3">
            <p className="text-sm font-semibold text-blue-900">{ROOM_NAME}</p>
            <p className="mt-0.5 text-xs text-blue-700">
              Study room · seats 6 · whiteboard &amp; projector
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCheck();
            }}
            className="space-y-5"
          >
            <div>
              <label
                htmlFor="date"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
              >
                <CalendarDays className="h-4 w-4 text-slate-400" />
                Date
              </label>
              <input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="start"
                  className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
                >
                  <Clock className="h-4 w-4 text-slate-400" />
                  Start time
                </label>
                <input
                  id="start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="end"
                  className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
                >
                  <Clock className="h-4 w-4 text-slate-400" />
                  End time
                </label>
                <input
                  id="end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 active:scale-[0.99]"
            >
              <Search className="h-4 w-4" />
              Check Availability
            </button>
          </form>

          {result && styles && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-6 rounded-xl border p-4 transition-all ${styles.card}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${styles.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${styles.dot} bg-white/80`} />
                  {result.available ? "Available" : "Unavailable"}
                </span>
                <code className="rounded bg-white/70 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                  {result.reasonCode}
                </code>
              </div>
              <p className="mt-2 text-sm text-slate-700">{result.message}</p>
            </div>
          )}

          {result && result.reasonCode !== "EMPTY_INPUT" && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={handleExplain}
                disabled={explaining}
                className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {explaining ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-slate-400" />
                )}
                {explaining ? "Generating explanation…" : "Explain availability"}
              </button>

              {explanation && (
                <section
                  aria-live="polite"
                  className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI-generated explanation
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {explanation}
                  </p>
                </section>
              )}
            </div>
          )}
        </main>

        <footer className="mt-auto pt-8 text-center text-xs text-slate-400">
          Demo data only — bookings shown are fictional.
        </footer>
      </div>
    </div>
  );
}

export default App;
