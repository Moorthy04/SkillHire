import clsx from "clsx";
import { BadgeCheck, Flag, Play } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { COLUMN_TONES, DOT } from "@/components/hr/tones";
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

/**
 * A job as one card: who's applied, a single bar showing where everyone stands (each stage in its board colour),
 * and the one thing happening now.
 */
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
            <p className="mt-1 truncate text-[14px] text-ink-2">
              {[job.department, place, untilDeadline(job.deadline)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[34px] leading-none font-bold tracking-[-0.04em] tabular-nums">{job.applicants}</div>
            <div className="mt-1 text-[12px] font-medium text-ink-2">
              {job.applicants === 1 ? "applicant" : "applicants"}
            </div>
          </div>
        </div>

        <StageBar columns={job.columns} tones={tones} total={job.applicants} delay={0.04 * index} />

        <div className="mt-auto flex items-center gap-4 border-t border-hairline pt-5">
          <JobNow job={job} tones={tones} />
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {job.people.length > 0 && (
              <span className="@max-[26rem]:hidden">
                <AvatarStack people={job.people} total={job.applicants} size={26} max={3} />
              </span>
            )}
            <span className="text-[12px] whitespace-nowrap text-ink-2">
              {job.new_this_week ? (
                <>
                  <b className="font-semibold text-success">+{job.new_this_week}</b> this week
                </>
              ) : (
                <span className="@max-[26rem]:hidden">None new this week</span>
              )}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/**
 * Where everyone stands, as one bar like Screen Time's: a segment per stage with people in it, sized by how
 * many. Under it, those stages by name; the round that's running pulses.
 */
function StageBar({ columns, tones, total, delay }) {
  const stages = columns.map((c, i) => ({ ...c, tone: tones[i] }));
  const filled = stages.filter((c) => c.count > 0);
  const legend = stages.filter((c) => c.count > 0 || c.status === "open");
  return (
    <div className="mt-6 mb-6">
      <div aria-hidden className="flex h-3 w-full gap-[3px] overflow-hidden rounded-full bg-fill">
        {filled.map((c, i) => (
          <motion.span
            key={c.key}
            className={clsx(
              "h-full min-w-2 origin-left first:rounded-l-full last:rounded-r-full",
              c.tone === "neutral" ? "bg-ink-3/45" : DOT[c.tone],
            )}
            style={{ flexGrow: c.count, flexBasis: 0 }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={spring(delay + 0.15 + i * 0.06)}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
        {total === 0 && <li className="text-ink-3">No applicants yet</li>}
        {legend.map((c) => (
          <li key={c.key} className="flex min-w-0 items-center gap-1.5">
            <span
              className={clsx("size-2 shrink-0 rounded-full", DOT[c.tone], c.status === "open" && "animate-pulse")}
            />
            <span className="max-w-[16em] truncate text-ink-2">{c.title}</span>
            <span className="font-semibold tabular-nums">{c.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The one thing to know about a job right now, at the foot of its card. */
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
      icon: <Play className="translate-x-px fill-current" />,
      title: `Start the ${next.title}`,
      lines: [waiting ? `${plural(waiting, "candidate")} waiting` : "Nobody waiting yet"],
    };
  } else {
    state = {
      eyebrow: "Decision",
      icon: job.deciding || !job.hired ? <Flag /> : <BadgeCheck />,
      title: job.deciding ? `${plural(job.deciding, "finalist")} to decide` : job.hired ? "Hired" : "Rounds complete",
      lines: [
        [job.offers_out && plural(job.offers_out, "offer") + " out", job.hired && `${job.hired} hired`]
          .filter(Boolean)
          .join(" · ") || null,
      ],
    };
  }
  const lines = state.lines.filter(Boolean).join(" · ");
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3.5">
      {state.meter ? (
        <Ring pct={state.meter.pct} tone={state.meter.tone} />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-fill text-ink-2 [&_svg]:size-[18px]">
          {state.icon}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-[11px] leading-4 font-semibold tracking-[0.07em] text-ink-3 uppercase">{state.eyebrow}</p>
        <p className="truncate text-[15px] leading-[1.3] font-semibold tracking-[-0.012em]">{state.title}</p>
        {lines && <p className="truncate text-[13px] text-ink-2">{lines}</p>}
      </div>
    </div>
  );
}

const STROKE = {
  neutral: "text-ink-3",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  violet: "text-violet",
  pink: "text-pink",
  teal: "text-teal",
};

/** How far through the running round everyone is, as a small ring in the round's colour. */
function Ring({ pct, tone }) {
  const size = 44;
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className={clsx("relative grid shrink-0 place-items-center", STROKE[tone])} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(100, pct) / 100) }}
          transition={spring(0.3)}
        />
      </svg>
      <span className="absolute text-[11px] font-semibold text-ink tabular-nums">{Math.round(pct)}%</span>
    </span>
  );
}
