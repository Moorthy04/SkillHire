import clsx from "clsx";

export const ASSESSMENT_ROUNDS = ["aptitude", "mcq", "coding"];

export function isAssessment(round) {
  return ASSESSMENT_ROUNDS.includes(round.round_type);
}

export const PROGRESS_TONE = {
  locked: "neutral",
  invited: "accent",
  scheduled: "accent",
  in_progress: "warning",
  completed: "violet",
  qualified: "success",
  not_qualified: "danger",
  absent: "danger",
};

export const OFFER_STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Awaiting your reply", tone: "accent" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
  expired: { label: "Expired", tone: "warning" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

export const ACTIVE = ["applied", "in_progress", "final_review", "selected", "on_hold", "offered"];

const STAGES = ["Applied", "Rounds", "Decision", "Offer"];

function stageIndex(status) {
  switch (status) {
    case "applied":
      return 0;
    case "in_progress":
    case "not_qualified":
      return 1;
    case "final_review":
    case "selected":
    case "on_hold":
    case "rejected":
      return 2;
    case "offered":
    case "hired":
    case "offer_declined":
      return 3;
    default:
      return 0;
  }
}

/** Four-step progress: applied → rounds → decision → offer. */
export function StageStepper({ status, className }) {
  const current = stageIndex(status);
  const failed = status === "not_qualified" || status === "rejected";
  const closed = status === "withdrawn";
  return (
    <div className={clsx("flex items-center gap-1.5", className)} aria-label={`Stage: ${STAGES[current]}`}>
      {STAGES.map((stage, i) => {
        const done = i < current || (i === current && status === "hired");
        const here = i === current;
        return (
          <div key={stage} className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div
              className={clsx(
                "h-1 rounded-full transition-colors",
                closed
                  ? "bg-fill-2"
                  : done
                    ? "bg-accent"
                    : here
                      ? failed
                        ? "bg-danger"
                        : "bg-accent/60"
                      : "bg-fill-2",
              )}
            />
            <span className={clsx("truncate text-[11px]", here ? "font-medium text-ink" : "text-ink-3")}>{stage}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Section heading used inside long forms. */
export function SectionTitle({ title, subtitle }) {
  return (
    <div className="mb-5">
      <h2 className="text-title-3">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[14px] text-ink-2">{subtitle}</p>}
    </div>
  );
}
