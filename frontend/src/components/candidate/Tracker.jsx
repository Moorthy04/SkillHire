import clsx from "clsx";
import { Check, X } from "lucide-react";

import { isAssessment } from "@/components/candidate/shared";
import { date, dateTime, midSentence, shortDateTime } from "@/lib/format";

function roundStep(round) {
  switch (round.status) {
    case "qualified":
      return { state: "done", note: "Qualified" };
    case "not_qualified":
      return { state: "failed", note: "Not this time" };
    case "absent":
      return { state: "failed", note: "Missed" };
    case "completed":
      return { state: "current", note: "Awaiting result" };
    case "in_progress":
      return { state: "current", note: "In progress" };
    case "scheduled":
      return { state: "current", note: round.session ? dateTime(round.session.scheduled_at) : "Scheduled" };
    case "invited": {
      if (!isAssessment(round)) return { state: "current", note: "Being scheduled" };
      const opens = round.opens_at && new Date(round.opens_at).getTime() > Date.now();
      if (opens) return { state: "current", note: `Opens ${midSentence(shortDateTime(round.opens_at))}` };
      if (round.entry_closes_at) return { state: "current", note: `Join by ${midSentence(shortDateTime(round.entry_closes_at))}` };
      return { state: "current", note: round.closes_at ? `Closes ${midSentence(shortDateTime(round.closes_at))}` : "Open now" };
    }
    default:
      return { state: "todo", note: "" };
  }
}

const DECISION = {
  final_review: { state: "current", note: "Under review" },
  on_hold: { state: "current", note: "On hold" },
  selected: { state: "done", note: "Selected" },
  rejected: { state: "failed", note: "Not selected" },
  offered: { state: "done", note: "Selected" },
  hired: { state: "done", note: "Selected" },
  offer_declined: { state: "done", note: "Selected" },
};

function offerStep(application) {
  switch (application.status) {
    case "offered":
      return {
        state: "current",
        note: application.offer ? `Reply by ${date(application.offer.respond_by, "d MMM")}` : "Sent",
      };
    case "hired":
      return { state: "done", note: "Accepted" };
    case "offer_declined":
      return { state: "done", note: "Declined" };
    case "selected":
      return { state: "todo", note: "On its way" };
    default:
      return { state: "todo", note: "" };
  }
}

/** Every step of an application, from applying to the offer, each marked done, current, failed or to come. */
export function trackSteps(application) {
  const steps = [
    { key: "applied", title: "Applied", state: "done", note: date(application.created_at, "d MMM") },
    ...application.rounds.map((r) => ({ key: `r${r.id}`, title: r.title, ...roundStep(r) })),
    { key: "decision", title: "Decision", ...(DECISION[application.status] ?? { state: "todo", note: "" }) },
    { key: "offer", title: "Offer", ...offerStep(application) },
  ];
  // Once a step fails, the ones after it never happen.
  const failed = steps.findIndex((s) => s.state === "failed");
  return failed < 0 ? steps : steps.map((s, i) => (i > failed ? { ...s, state: "skipped", note: "" } : s));
}

function Dot({ state }) {
  if (state === "done") {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-white">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  }
  if (state === "failed") {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-danger text-white">
        <X className="size-3.5" strokeWidth={3} />
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft ring-2 ring-accent ring-inset">
        <span className="size-2 animate-pulse rounded-full bg-accent" />
      </span>
    );
  }
  return (
    <span
      className={clsx("size-6 shrink-0 rounded-full border-2 border-fill-2 bg-surface", state === "skipped" && "opacity-50")}
    />
  );
}

/**
 * An application's progress the way Apple tracks an order: a line of steps that fills in as it moves. Under
 * each step, its name and what's happening; on phones, just the dots and the step that matters now.
 */
export function Tracker({ steps, className }) {
  const focus = steps.find((s) => s.state === "current" || s.state === "failed") ?? steps.findLast((s) => s.state === "done");
  return (
    <div className={className}>
      <ol className="flex" aria-label="Application progress">
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          return (
            <li key={step.key} className={clsx("min-w-0", last ? "shrink-0 sm:flex-1" : "flex-1")}>
              <div className="flex items-center">
                <Dot state={step.state} />
                {!last && (
                  <span
                    aria-hidden
                    className={clsx(
                      "mx-1.5 h-[3px] flex-1 rounded-full",
                      step.state === "done" ? "bg-success" : "bg-fill-2",
                    )}
                  />
                )}
              </div>
              <div className="pr-3 max-sm:sr-only">
                <p
                  className={clsx(
                    "mt-3 line-clamp-2 text-[13px] leading-[1.3] font-semibold",
                    step.state === "current" ? "text-accent" : step.state === "failed" ? "text-danger" : null,
                    (step.state === "todo" || step.state === "skipped") && "text-ink-3",
                  )}
                >
                  {step.title}
                </p>
                {step.note && <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[1.35] text-ink-2">{step.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {focus && (
        <p className="mt-3.5 text-[14px] sm:hidden">
          <span className="font-semibold">{focus.title}</span>
          {focus.note && <span className="text-ink-2"> · {focus.note}</span>}
        </p>
      )}
    </div>
  );
}
