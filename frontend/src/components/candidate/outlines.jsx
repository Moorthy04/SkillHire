import clsx from "clsx";

import { Card, Skeleton } from "@/components/ui";

/*
 * Loading outlines for the cards candidates see most: the same shells, paddings and line boxes as the real
 * cards, with a placeholder wherever data will land.
 */

const SKILLS = [
  ["w-14", "w-[72px]", "w-12", "w-16"],
  ["w-16", "w-12", "w-20"],
  ["w-12", "w-[68px]", "w-14", "w-10"],
];

/**
 * A JobCard on its way: logo and company, title, facts, salary, skill chips and the deadline. `bookmark` keeps
 * the save button's slot, which only candidates see.
 */
export function JobCardOutline({ index = 0, bookmark = true, className }) {
  const skills = SKILLS[index % SKILLS.length];
  return (
    <Card className={clsx("flex flex-col p-6", className)}>
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 !rounded-[22%]" />
        <span className="min-w-0 flex-1">
          <Skeleton className={clsx("h-3.5 !rounded-full", index % 2 ? "w-24" : "w-32")} />
        </span>
        {bookmark && (
          <span className="-mr-2 grid size-9 place-items-center">
            <Skeleton className="size-[18px] !rounded-md" />
          </span>
        )}
      </div>
      <div className="mt-4 flex h-6 items-center">
        <Skeleton className={clsx("h-[18px] !rounded-full", index % 2 ? "w-3/5" : "w-4/5")} />
      </div>
      <div className="mt-1.5 flex h-5 items-center">
        <Skeleton className="h-3.5 w-1/2 !rounded-full" />
      </div>
      <div className="mt-3 flex h-[22px] items-center">
        <Skeleton className="h-3.5 w-32 !rounded-full" />
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {skills.map((w, i) => (
          <Skeleton key={i} className={clsx("h-[26px] !rounded-full", w)} />
        ))}
      </div>
      <div className="mt-auto flex h-5 items-center pt-6">
        <Skeleton className="h-3 w-20 !rounded-full" />
      </div>
    </Card>
  );
}

/** One line of text as a placeholder: a box the height of the real line, a bar the height of its letters. */
export function Line({ box, bar, className }) {
  return (
    <div className={clsx("flex items-center", box)}>
      <Skeleton className={clsx("max-w-full !rounded-full", bar, className)} />
    </div>
  );
}

/** An application card on its way: logo, title, company line, status badge and the round tracker. */
export function ApplicationCardOutline({ steps = 5, index = 0 }) {
  return (
    <div className="card p-6 sm:p-7">
      <div className="flex items-start gap-4">
        <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
        <div className="min-w-0 flex-1">
          <div className="flex h-6 items-center">
            <Skeleton className={clsx("h-[17px] !rounded-full", index % 2 ? "w-2/5" : "w-1/2")} />
          </div>
          <div className="mt-0.5 flex h-5 items-center">
            <Skeleton className={clsx("h-3.5 !rounded-full", index % 2 ? "w-1/3" : "w-2/5")} />
          </div>
        </div>
        <Skeleton className="h-6 w-24 shrink-0 !rounded-full max-sm:hidden" />
      </div>
      <TrackerOutline steps={steps} className="mt-7" />
    </div>
  );
}

/**
 * The Tracker's dots, connectors and step names, before the steps are known. Applied, decision and offer plus at
 * least two rounds makes five. Only the first steps carry a note line, as the steps still to come have none.
 */
export function TrackerOutline({ steps = 5, className }) {
  return (
    <div className={className}>
      <ol className="flex">
        {Array.from({ length: steps }, (_, i) => {
          const last = i === steps - 1;
          return (
            <li key={i} className={clsx("min-w-0", last ? "shrink-0 sm:flex-1" : "flex-1")}>
              <div className="flex items-center">
                <Skeleton className="size-6 shrink-0 !rounded-full" />
                {!last && <span className="mx-1.5 h-[3px] flex-1 rounded-full bg-fill-2" />}
              </div>
              <div className="pr-3 max-sm:hidden">
                <Line box="mt-3 h-[17px]" bar="h-2.5" className={i % 2 ? "w-16" : "w-20"} />
                {i < 3 && <Line box="mt-0.5 h-[17px]" bar="h-2" className="w-12" />}
              </div>
            </li>
          );
        })}
      </ol>
      <Line box="mt-3.5 h-[21px] sm:hidden" bar="h-3" className="w-1/2" />
    </div>
  );
}

/** The up-next hero on its way: eyebrow, the big title, two lines under it, the buttons and the glossy glyph. */
export function HeroOutline() {
  return (
    <div className="card relative isolate overflow-hidden !rounded-sheet p-7 sm:p-10">
      <Skeleton className="absolute top-1/2 right-[7%] size-40 -translate-y-1/2 rotate-[-8deg] !rounded-[44px] max-md:hidden" />
      <Line box="h-[18px]" bar="h-3" className="w-36" />
      <div className="mt-2 flex h-[1.05em] items-center text-[clamp(2rem,4.5vw,3rem)]">
        <Skeleton className="h-[0.78em] w-[min(26rem,80%)] !rounded-full" />
      </div>
      <Line box="mt-2 h-[25px]" bar="h-4" className="w-[min(18rem,75%)]" />
      <Line box="mt-1 h-[22px]" bar="h-3.5" className="w-[min(14rem,60%)]" />
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Skeleton className="h-12 w-36 !rounded-full" />
        <Skeleton className="h-11 w-24 !rounded-full" />
      </div>
    </div>
  );
}
