import clsx from "clsx";
import { format } from "date-fns";
import { motion } from "motion/react";
import { Link } from "react-router";

import { Skeleton } from "@/components/ui";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.7, delay });

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** A live word in a greeting's sentence: a pill you can tap, set in the sentence like a name in a message. */
export function Token({ to, href, tone, children }) {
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

/**
 * The top of a home page, said rather than charted: the date, a big greeting and one sentence about the day,
 * with the parts you'd act on set as live tokens. Nothing boxed in. While the sentence loads, two lines of it
 * shimmer in its place, and the name does too while the person isn't known yet.
 */
export function Greeting({ name, sentence, loading, actions }) {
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
        {greeting()},{" "}
        {name == null ? (
          <Skeleton className="inline-block h-[0.78em] w-[3.6em] align-[-0.06em] !rounded-[0.2em]" />
        ) : (
          `${name.split(" ")[0]}.`
        )}
      </motion.h1>
      {sentence ? (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring(0.12)}
          className="mt-6 max-w-[30em] text-[clamp(1.25rem,2.2vw,1.75rem)] leading-[1.55] font-semibold tracking-[-0.022em] text-ink-2"
        >
          {sentence}
        </motion.p>
      ) : (
        loading && (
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
        )
      )}
      {actions && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring(0.2)}
          className="mt-8 flex flex-wrap gap-2.5"
        >
          {actions}
        </motion.div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ numbers */

/*
 * Where each of the five numbers sits. Phones: the first across the top, the rest two by two. Tablets: the first
 * across the top, the rest in a row. Wide screens: all five in one row. Hairlines only between neighbours.
 */
const CELL = [
  "col-span-2 sm:col-span-4 xl:col-span-1",
  "border-t xl:border-l",
  "border-t border-l",
  "border-t sm:border-l",
  "border-t border-l",
];

const STRIP = "card grid grid-cols-2 overflow-hidden !rounded-[28px] sm:grid-cols-4 xl:grid-cols-[1.5fr_repeat(4,1fr)]";
const CELL_BASE = "flex min-w-0 flex-col justify-between gap-4 border-hairline p-5 sm:px-6 xl:border-t-0 xl:px-7 xl:py-6";

/** A count per day for the last two weeks, as a quiet line under the first number. */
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

/** The strip before its numbers arrive: the same cells, labels and hairlines, a shimmering figure in each. */
export function NumberStripSkeleton({ items }) {
  return (
    <div aria-hidden className={STRIP}>
      {items.map((n, i) => (
        <div key={n.label} className={clsx(CELL_BASE, CELL[i])}>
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

/** A number you can open, or one that's only there to be read. */
function Cell({ to, className, children }) {
  return to ? (
    <Link to={to} className={clsx(className, "transition-colors hover:bg-fill/40 focus-ring")}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

/**
 * Five numbers on one strip of glass, Apple-keynote style: big figures, small words. The first one carries the
 * last two weeks as a sparkline, and how many of them came this week.
 */
export function NumberStrip({ label, items, series }) {
  const week = series.slice(-7).reduce((sum, d) => sum + d.count, 0);
  return (
    <motion.nav
      aria-label={label}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring(0.24)}
      className={STRIP}
    >
      {items.map((n, i) => (
        <Cell key={n.label} to={n.to} className={clsx(CELL_BASE, CELL[i])}>
          <span className="truncate text-[14px] font-medium text-ink-2">{n.label}</span>
          <span className="flex items-end justify-between gap-4">
            <span className="text-[36px] leading-[0.9] font-bold tracking-[-0.045em] tabular-nums sm:text-[44px]">
              {n.value}
            </span>
            {i === 0 && (
              <span className="flex flex-col items-end gap-1">
                <Sparkline series={series} />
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
        </Cell>
      ))}
    </motion.nav>
  );
}
