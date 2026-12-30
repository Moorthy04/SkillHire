import clsx from "clsx";
import { Check, ListChecks, MonitorPlay, Users } from "lucide-react";

import { RoundIcon } from "@/components/domain";
import { plural } from "@/lib/format";

/** How a round runs. HR names the round; the format only decides the mechanics. */
export const FORMATS = [
  {
    value: "test",
    label: "Online test",
    icon: ListChecks,
    body: "Timed and proctored. Choice and coding questions, scored automatically.",
  },
  {
    value: "interview",
    label: "Interview",
    icon: Users,
    body: "A video call. Your interviewers fill in a scorecard.",
  },
  {
    value: "live_practical",
    label: "Live practical",
    icon: MonitorPlay,
    body: "The candidate shares their screen and works on a task live.",
  },
];

export const FORMAT = Object.fromEntries(FORMATS.map((f) => [f.value, f]));

/** Optional starting points. Everything they fill in stays editable. */
export const TEMPLATES = [
  { title: "Aptitude test", round_type: "test", duration_minutes: 30, cutoff_type: "score", cutoff_value: 60 },
  { title: "Technical quiz", round_type: "test", duration_minutes: 20, cutoff_type: "score", cutoff_value: 60 },
  { title: "Coding challenge", round_type: "test", duration_minutes: 60, cutoff_type: "score", cutoff_value: 50 },
  { title: "Phone screen", round_type: "interview", duration_minutes: 30, cutoff_type: "score", cutoff_value: 60 },
  {
    title: "Technical interview",
    round_type: "interview",
    duration_minutes: 45,
    cutoff_type: "score",
    cutoff_value: 60,
  },
  { title: "System design", round_type: "interview", duration_minutes: 60, cutoff_type: "score", cutoff_value: 60 },
  {
    title: "Pair programming",
    round_type: "live_practical",
    duration_minutes: 60,
    cutoff_type: "score",
    cutoff_value: 60,
  },
  { title: "HR interview", round_type: "interview", duration_minutes: 30, cutoff_type: "score", cutoff_value: 60 },
];

export const DEFAULT_LENGTH = { test: 30, interview: 45, live_practical: 60 };

export const DEFAULT_RUBRIC = {
  interview: ["Role knowledge", "Problem solving", "Communication"],
  live_practical: ["Problem solving", "Code quality", "Communication"],
};

export function cutoffText(round) {
  const v = Number(round.cutoff_value);
  if (round.cutoff_type === "score") return `Pass at ${v}%`;
  if (round.cutoff_type === "top_n") return `Top ${v}`;
  return `Top ${v}%`;
}

/** The short facts shown under a round's name: length, content and cutoff. */
export function roundFacts(round) {
  const content =
    round.round_type === "test"
      ? round.question_count
        ? plural(round.question_count, "question")
        : "No questions yet"
      : plural(round.rubric?.length ?? 0, "criterion", "criteria");
  return [`${round.duration_minutes} min`, content, cutoffText(round)];
}

/** A glossy app-icon tile for a round format. */
export { RoundIcon as FormatGlyph };

/** Three large choices for a round's format. */
export function FormatPicker({ value, onChange, disabled, compact }) {
  return (
    <div role="radiogroup" aria-label="Format" className={clsx("grid gap-2.5", !compact && "sm:grid-cols-3")}>
      {FORMATS.map((format) => {
        const on = value === format.value;
        return (
          <button
            key={format.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(format.value)}
            className={clsx(
              "relative flex gap-3 rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow] disabled:cursor-not-allowed disabled:opacity-50",
              compact ? "items-center" : "items-start sm:flex-col",
              on
                ? "border-accent bg-accent-soft/50 shadow-[0_0_0_1px_var(--color-accent)]"
                : "border-hairline hover:border-ink-3/60 hover:bg-fill/40",
            )}
          >
            <RoundIcon type={format.value} size={compact ? 36 : 40} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold leading-5">{format.label}</span>
              <span className="mt-1 block text-[13px] leading-[18px] text-ink-2">{format.body}</span>
            </span>
            <span
              className={clsx(
                "grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors",
                !compact && "sm:absolute sm:top-4 sm:right-4",
                on ? "border-accent bg-accent text-white" : "border-field/60",
              )}
            >
              {on && <Check className="size-3" strokeWidth={3.5} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
