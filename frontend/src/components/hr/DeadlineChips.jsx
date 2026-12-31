import clsx from "clsx";

import { toLocalInput } from "@/lib/format";

const SPANS = [
  { days: 1, label: "+1 day" },
  { days: 2, label: "+2 days" },
  { days: 3, label: "+3 days" },
  { days: 7, label: "+1 week" },
];

/** The end of the day `days` after `opens` (a datetime-local value): "give them 3 days" means until 11:59 PM. */
function endOfDay(opens, days) {
  const d = new Date(opens);
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  return toLocalInput(d.toISOString());
}

/** One tap sets "submit by" to the end of a day, counted from when the test opens. */
export function DeadlineChips({ opens, closes, onPick, disabled }) {
  if (!opens) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Deadline after the test opens">
      {SPANS.map(({ days, label }) => {
        const value = endOfDay(opens, days);
        const active = value === closes;
        return (
          <button
            key={days}
            type="button"
            disabled={disabled}
            onClick={() => onPick(value)}
            aria-pressed={active}
            className={clsx(
              "inline-flex h-7 items-center rounded-full px-2.5 text-[13px] font-medium transition-[background-color,color,scale] focus-ring active:scale-[0.96] disabled:opacity-40",
              active ? "bg-ink text-canvas" : "bg-fill text-ink hover:bg-fill-2",
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
