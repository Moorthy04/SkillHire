import clsx from "clsx";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { COLUMN_TONES, DOT, INK, SOFT } from "@/components/hr/tones";
import { AvatarStack } from "@/components/ui";
import { midSentence, plural, shortDateTime, untilDeadline, WORK_MODE } from "@/lib/format";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.6, delay });

/** Each board column's colour: rounds take turns through the board tints, the ends stay fixed. */
function columnTones(columns) {
  let round = -1;
  return columns.map((c) => {
    if (c.key === "applied") return "neutral";
    if (c.key === "decision") return "accent";
    round += 1;
    return COLUMN_TONES[round % COLUMN_TONES.length];
  });
}

/** A Basecamp-style project card: the job, a Fizzy-style mini board, what's happening now and who's in it. */
export function JobBoardCard({ job, index }) {
  const tones = columnTones(job.columns);
  const place = job.location || WORK_MODE[job.work_mode];
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring(0.04 * index)}>
      <Link to={`/hr/jobs/${job.id}`} className="card card-lift @container flex h-full flex-col p-6 sm:p-7">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[22px] leading-[1.2] font-semibold tracking-[-0.024em] text-balance">
              {job.title}
            </h3>
            <p className="mt-1 text-[14px] text-ink-2">
              {[job.department, place, untilDeadline(job.deadline)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[30px] leading-none font-bold tracking-[-0.035em] tabular-nums">{job.applicants}</div>
            <div className="mt-1 text-[12px] font-medium text-ink-2">
              {job.applicants === 1 ? "applicant" : "applicants"}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-5 @md:flex-row @md:items-stretch">
          <MiniBoard columns={job.columns} tones={tones} />
          <JobNow job={job} tones={tones} />
        </div>

        <div className="mt-auto flex min-h-8 items-center gap-3 pt-6">
          {job.people.length > 0 && <AvatarStack people={job.people} total={job.applicants} size={28} max={4} />}
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2">
            {job.new_this_week ? (
              <>
                <b className="font-semibold text-success">+{job.new_this_week}</b> this week
              </>
            ) : job.applicants ? (
              "None new this week"
            ) : (
              "No applicants yet"
            )}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

function MiniBoard({ columns, tones }) {
  return (
    <div
      aria-label="Applicants by stage"
      className="-mx-1 flex shrink-0 gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {columns.map((c, i) => (
        <Pill key={c.key} column={c} tone={tones[i]} slim={columns.length > 5} />
      ))}
    </div>
  );
}

const RING = {
  neutral: "ring-ink-3/40",
  accent: "ring-accent/45",
  success: "ring-success/45",
  warning: "ring-warning/45",
  danger: "ring-danger/45",
  violet: "ring-violet/45",
  pink: "ring-pink/45",
  teal: "ring-teal/45",
};

/** One board column folded into a pill, the way Fizzy shows a column with its count on top. */
function Pill({ column, tone, slim }) {
  const open = column.status === "open";
  const done = column.status === "completed" && column.count === 0;
  const quiet = column.count === 0 && !open;
  return (
    <div
      title={`${column.title}: ${column.count}`}
      className={clsx(
        "flex h-[168px] shrink-0 flex-col items-center gap-2.5 rounded-full pt-1.5 pb-3.5",
        slim ? "w-9" : "w-11",
        SOFT[tone],
        open && clsx("ring-2 ring-inset", RING[tone]),
      )}
    >
      <span
        className={clsx(
          "grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[13px] font-semibold tabular-nums shadow-card dark:bg-elevated",
          quiet ? "text-ink-3" : INK[tone],
        )}
      >
        {done ? <Check className="size-3.5" strokeWidth={3} /> : column.count}
      </span>
      <span
        className={clsx(
          "max-h-[104px] min-h-0 overflow-hidden text-[10.5px] leading-[13px] font-semibold tracking-[0.06em] uppercase [writing-mode:vertical-rl]",
          INK[tone],
          quiet && "opacity-60",
        )}
      >
        {column.title}
      </span>
      {open && <span className={clsx("mt-auto size-1.5 shrink-0 animate-pulse rounded-full", DOT[tone])} />}
    </div>
  );
}

/** The one thing to know about a job right now, beside its board. */
function JobNow({ job, tones }) {
  const { current_round: current, progress, next_round: next } = job;
  let state;
  if (current) {
    const index = job.columns.findIndex((c) => c.key === `r${current.id}`);
    const live = current.round_type !== "test";
    const pct = progress.total ? (100 * progress.done) / progress.total : 0;
    state = {
      eyebrow: "Now",
      title: current.title,
      dot: DOT[tones[index]],
      meter: { pct, tone: tones[index] },
      lines: [
        `${progress.done} of ${progress.total} ${live ? "scored" : "finished"}`,
        live
          ? progress.waiting
            ? `${progress.waiting} still to book`
            : `${progress.scheduled} booked`
          : progress.closes_at && `Closes ${midSentence(shortDateTime(progress.closes_at))}`,
      ],
    };
  } else if (next) {
    const index = job.columns.findIndex((c) => c.key === `r${next.id}`);
    const waiting = job.columns[index - 1]?.count ?? 0;
    state = {
      eyebrow: "Next",
      title: `Start the ${next.title}`,
      lines: [waiting ? `${plural(waiting, "candidate")} waiting` : "Nobody waiting yet"],
    };
  } else {
    state = {
      eyebrow: "Decision",
      title: job.deciding ? `${plural(job.deciding, "finalist")} to decide` : job.hired ? "Hired" : "Rounds complete",
      lines: [
        [job.offers_out && plural(job.offers_out, "offer") + " out", job.hired && `${job.hired} hired`]
          .filter(Boolean)
          .join(" · ") || null,
      ],
    };
  }
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center border-hairline @max-md:border-t @max-md:pt-5 @md:border-l @md:pl-6">
      <p className="text-[12px] leading-4 font-semibold tracking-[0.06em] text-ink-3 uppercase">{state.eyebrow}</p>
      <p className="mt-1.5 flex items-center gap-2 text-[17px] leading-[1.3] font-semibold tracking-[-0.016em]">
        {state.dot && <span className={clsx("size-2 shrink-0 animate-pulse rounded-full", state.dot)} />}
        <span className="min-w-0 text-balance">{state.title}</span>
      </p>
      {state.meter && (
        <div className="mt-3 h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-fill-2">
          <motion.div
            className={clsx("h-full rounded-full", DOT[state.meter.tone])}
            initial={{ width: 0 }}
            animate={{ width: `${state.meter.pct}%` }}
            transition={spring(0.25)}
          />
        </div>
      )}
      <div className="mt-2.5 space-y-0.5 text-[14px] text-ink-2">
        {state.lines.filter(Boolean).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}
