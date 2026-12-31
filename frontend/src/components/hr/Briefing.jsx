import clsx from "clsx";
import { format } from "date-fns";
import { CalendarClock, Plus, Sparkles, UserPlus } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { Avatar, ButtonLink, Scribble, Skeleton } from "@/components/ui";
import { dayName, spell, timeOfDay } from "@/lib/format";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.7, delay });

/* Things moving on their own: on the shelf, but not waiting on anyone. */
const QUIET = new Set(["test_running", "draft"]);

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** A live word in the briefing: a pill you can tap, set in the sentence like a name in a message. */
function Token({ to, href, tone, children }) {
  const className = clsx(
    "mx-0.5 inline-flex translate-y-[-0.06em] items-center gap-1.5 rounded-full py-[0.08em] pr-[0.55em] pl-[0.5em] align-middle text-ink",
    "transition-[filter,transform] duration-200 hover:brightness-[0.97] active:scale-[0.97] focus-ring dark:hover:brightness-125",
    tone,
  );
  return href ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}

function when(at) {
  const day = dayName(at);
  const lead = day === "Today" || day === "Tomorrow" ? day.toLowerCase() : `on ${day}`;
  return `${lead} at ${timeOfDay(at)}`;
}

/** "Four things need you, three interviews are booked, and next up is ⟨Isha Menon⟩ tomorrow at 10:00 AM." */
function Sentence({ data }) {
  const waiting = data.attention.filter((a) => !QUIET.has(a.kind)).length;
  const sessions = data.schedule.filter((s) => s.kind === "session");
  const word = sessions.every((s) => s.round.round_type === "interview") ? "interview" : "session";
  const next = sessions[0];
  const running = data.attention.some((a) => a.kind === "test_running");

  const things = (
    <Token href="#needs" tone="bg-violet-soft">
      <Sparkles className="size-[0.72em] text-violet" />
      {waiting === 1 ? "One thing" : `${spell(waiting)} things`}
    </Token>
  );
  const booked = sessions.length > 0 && (
    <Token to="/hr/sessions" tone="bg-accent-soft">
      <CalendarClock className="size-[0.72em] text-accent" />
      {spell(sessions.length).toLowerCase()} {sessions.length === 1 ? word : `${word}s`}
    </Token>
  );
  const person = next && (
    <Token to={`/hr/applications/${next.application_id}`} tone="bg-fill">
      <Avatar name={next.person.name} src={next.person.avatar} size={22} className="-ml-[0.2em]" />
      {next.person.name}
    </Token>
  );

  if (waiting === 0 && !booked) {
    return (
      <>
        Nothing needs you right now
        {running ? (
          ", and a test is running."
        ) : (
          <>
            . Enjoy <Scribble>the quiet</Scribble>.
          </>
        )}
      </>
    );
  }
  if (waiting === 0) {
    return (
      <>
        Nothing needs you right now. You have {booked} booked{person && <>, and next up is {person} {when(next.at)}</>}.
      </>
    );
  }
  return (
    <>
      {things} {waiting === 1 ? "needs" : "need"} you
      {booked ? (
        <>
          , {booked} {sessions.length === 1 ? "is" : "are"} booked
          {person && (
            <>
              , and next up is {person} {when(next.at)}
            </>
          )}
          .
        </>
      ) : running ? (
        ", and a test is running."
      ) : (
        "."
      )}
    </>
  );
}

/**
 * The top of the dashboard, said rather than charted: the date, a big greeting and one sentence about the day,
 * with the parts you'd act on set as live tokens. Nothing boxed in.
 */
export function Briefing({ name, data, loading }) {
  return (
    <section className="relative">
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.08em] text-ink-3 uppercase"
      >
        <span className="relative flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-50" />
          <span className="relative size-2 rounded-full bg-success" />
        </span>
        {format(new Date(), "EEEE d MMMM")}
      </motion.p>
      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring(0.04)}
        className="mt-3 text-[clamp(2.75rem,6vw,5rem)] leading-[1] font-bold tracking-[-0.045em] text-balance"
      >
        {greeting()}, {name.split(" ")[0]}.
      </motion.h1>
      {data && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring(0.12)}
          className="mt-6 max-w-[30em] text-[clamp(1.25rem,2.2vw,1.75rem)] leading-[1.55] font-semibold tracking-[-0.022em] text-ink-2"
        >
          <Sentence data={data} />
        </motion.p>
      )}
      {!data && loading && (
        <div
          role="status"
          aria-label="Loading your day"
          className="mt-6 max-w-[30em] text-[clamp(1.25rem,2.2vw,1.75rem)] leading-[1.55]"
        >
          {["w-full", "w-3/5"].map((w) => (
            <div key={w} className="flex h-[1.71em] items-center">
              <Skeleton className={clsx("h-[1.15em] !rounded-full", w)} />
            </div>
          ))}
        </div>
      )}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring(0.2)}
        className="mt-8 flex flex-wrap gap-2.5"
      >
        <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
          New job
        </ButtonLink>
        <ButtonLink to="/hr/team" variant="ghost" icon={<UserPlus className="size-4" />}>
          Invite your team
        </ButtonLink>
      </motion.div>
    </section>
  );
}

/* ------------------------------------------------------------------ numbers */

const NUMBERS = [
  { key: "applicants", label: "Applicants", to: "/hr/candidates" },
  { key: "in_rounds", label: "In rounds", to: "/hr/candidates?status=in_progress" },
  { key: "final_review", label: "Final review", to: "/hr/candidates?status=final_review" },
  { key: "offers_sent", label: "Offers sent", to: "/hr/offers" },
  { key: "hired", label: "Hired", to: "/hr/offers" },
];

/*
 * Where each number sits. Phones: applicants across the top, the rest two by two. Tablets: applicants across
 * the top, the rest in a row. Wide screens: all five in one row. Hairlines only between neighbours.
 */
const CELL = [
  "col-span-2 sm:col-span-4 xl:col-span-1",
  "border-t xl:border-l",
  "border-t border-l",
  "border-t sm:border-l",
  "border-t border-l",
];

/** Applications per day for the last two weeks, as a quiet line under the applicant count. */
function Sparkline({ series }) {
  const w = 112;
  const h = 34;
  const max = Math.max(1, ...series.map((d) => d.count));
  const step = series.length > 1 ? w / (series.length - 1) : w;
  const points = series.map((d, i) => [i * step, h - 3 - (d.count / max) * (h - 6)]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible text-accent" aria-hidden>
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#spark-fill)" />
      <motion.path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: [0.25, 0.1, 0.25, 1], delay: 0.3 }}
      />
      <circle cx={points.at(-1)[0]} cy={points.at(-1)[1]} r={3} fill="currentColor" />
    </svg>
  );
}

/** The numbers strip before its numbers arrive: the same cells and hairlines, a label and a figure in each. */
export function NumbersSkeleton() {
  return (
    <div
      aria-hidden
      className="card grid grid-cols-2 overflow-hidden !rounded-[28px] sm:grid-cols-4 xl:grid-cols-[1.5fr_repeat(4,1fr)]"
    >
      {NUMBERS.map((n, i) => (
        <div
          key={n.key}
          className={clsx(
            "flex min-w-0 flex-col justify-between gap-4 border-hairline p-5 sm:px-6 xl:border-t-0 xl:px-7 xl:py-6",
            CELL[i],
          )}
        >
          <span className="truncate text-[14px] font-medium text-ink-2">{n.label}</span>
          <span className="flex items-end justify-between gap-4">
            <Skeleton className="h-8 w-12 !rounded-lg sm:h-10" />
            {i === 0 && (
              <span className="flex flex-col items-end gap-1">
                <Skeleton className="h-[34px] w-28 !rounded-lg" />
                <span className="flex h-[18px] items-center">
                  <Skeleton className="h-2.5 w-16 !rounded-full" />
                </span>
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The company's hiring in five numbers on one strip of glass, Apple-keynote style: big figures, small words. */
export function Numbers({ data }) {
  const week = data.series.slice(-7).reduce((sum, d) => sum + d.count, 0);
  return (
    <motion.nav
      aria-label="Hiring at a glance"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring(0.24)}
      className="card grid grid-cols-2 overflow-hidden !rounded-[28px] sm:grid-cols-4 xl:grid-cols-[1.5fr_repeat(4,1fr)]"
    >
      {NUMBERS.map((n, i) => (
        <Link
          key={n.key}
          to={n.to}
          className={clsx(
            "group flex min-w-0 flex-col justify-between gap-4 border-hairline p-5 transition-colors hover:bg-fill/40 focus-ring sm:px-6 xl:border-t-0 xl:px-7 xl:py-6",
            CELL[i],
          )}
        >
          <span className="truncate text-[14px] font-medium text-ink-2">{n.label}</span>
          <span className="flex items-end justify-between gap-4">
            <span className="text-[36px] leading-[0.9] font-bold tracking-[-0.045em] tabular-nums sm:text-[44px]">
              {data[n.key]}
            </span>
            {i === 0 && (
              <span className="flex flex-col items-end gap-1">
                <Sparkline series={data.series} />
                <span className="text-[12px] font-medium whitespace-nowrap text-ink-2">
                  {week ? (
                    <>
                      <b className="font-semibold text-success">+{week}</b> this week
                    </>
                  ) : (
                    "None this week"
                  )}
                </span>
              </span>
            )}
          </span>
        </Link>
      ))}
    </motion.nav>
  );
}
