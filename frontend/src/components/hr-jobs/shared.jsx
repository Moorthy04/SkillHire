import clsx from "clsx";
import { AlertTriangle, Check, ChevronRight } from "lucide-react";
import { motion } from "motion/react";

import { Link } from "react-router";

import { Badge } from "@/components/ui";
import { ApiError } from "@/lib/api";

/* The job editor's steps, in order. */
export const JOB_STEPS = ["Basics", "Pay & requirements", "Application form", "Rounds", "Review & publish"];

export const JOB_STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Live", tone: "success" },
  closed: { label: "Closed", tone: "warning" },
};

export function JobStatusBadge({ status }) {
  const s = JOB_STATUS[status];
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}

export const ROUND_STATUS = {
  draft: { label: "Not started", tone: "neutral" },
  open: { label: "In progress", tone: "accent" },
  completed: { label: "Completed", tone: "success" },
};

export function RoundStatusBadge({ status }) {
  const s = ROUND_STATUS[status];
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}

export const CUTOFF_LABEL = {
  score: "Minimum score",
  top_n: "Top N",
  percentile: "Top percent",
};

/** One plain sentence describing what a cutoff does. */
export function describeCutoff(type, value) {
  const v = Number(value) || 0;
  if (type === "score") return `Candidates scoring ${v}% or more move to the next round.`;
  if (type === "top_n") return `The ${v} highest-scoring candidates move on. Ties at the boundary all qualify.`;
  return `The top ${v}% of candidates who took part move on. Ties at the boundary all qualify.`;
}

export function Breadcrumbs({ items }) {
  return (
    <nav className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-ink-2">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="size-3.5 text-ink-3" />}
          {item.to ? (
            <Link to={item.to} className="transition-colors hover:text-ink">
              {item.label}
            </Link>
          ) : (
            <span className="text-ink">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Stepper({ steps, current, onSelect, reachable }) {
  return (
    <ol className="flex gap-1 overflow-x-auto rounded-2xl bg-fill p-1 scrollbar-thin">
      {steps.map((label, i) => {
        const active = i === current;
        const done = i < current;
        const can = reachable(i);
        return (
          <li key={label} className="min-w-fit flex-1">
            <button
              type="button"
              disabled={!can}
              onClick={() => onSelect(i)}
              className={clsx(
                "relative flex h-11 w-full items-center justify-center gap-2.5 rounded-xl px-3.5 text-[14px] font-medium transition-colors disabled:opacity-40",
                active ? "text-ink" : "text-ink-2 hover:text-ink",
              )}
            >
              {active && (
                <motion.span
                  layoutId="job-stepper"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  className="absolute inset-0 rounded-xl bg-surface shadow-card dark:bg-elevated"
                />
              )}
              <span
                className={clsx(
                  "relative grid size-6 shrink-0 place-items-center rounded-full text-[12px] tabular-nums",
                  active ? "bg-accent text-white" : done ? "bg-success text-white" : "bg-fill-2 text-ink-2",
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className="relative whitespace-nowrap">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** The `problems` list the publish endpoint returns when a job isn't ready. */
export function publishProblems(error) {
  if (error instanceof ApiError && Array.isArray(error.data.problems)) return error.data.problems;
  return [];
}

export function ProblemList({ problems }) {
  if (!problems.length) return null;
  return (
    <div className="rounded-2xl bg-warning-soft p-4 text-[14px] text-warning">
      <div className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="size-4" /> A few things to finish before publishing
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>
  );
}

export function SectionTitle({ title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-title-3">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[14px] text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Convert a value the API may send as a decimal string into an input-friendly string. */
export function num(value) {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : "";
}

export function nullable(value) {
  return value.trim() === "" ? null : value.trim();
}
