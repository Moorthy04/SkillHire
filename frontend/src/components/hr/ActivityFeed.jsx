import clsx from "clsx";
import { Link } from "react-router";

import { Avatar, Skeleton, SkeletonCircle } from "@/components/ui";
import { ago, APPLICATION_STATUS, dayName, groupByDay } from "@/lib/format";

function Names({ people }) {
  const bold = (p) => (
    <b key={p.id} className="font-semibold text-ink">
      {p.name}
    </b>
  );
  if (people.length === 1) return bold(people[0]);
  if (people.length === 2) {
    return (
      <>
        {bold(people[0])} and {bold(people[1])}
      </>
    );
  }
  if (people.length === 3) {
    return (
      <>
        {bold(people[0])}, {bold(people[1])} and {bold(people[2])}
      </>
    );
  }
  return (
    <>
      {bold(people[0])}, {bold(people[1])} and {people.length - 2} others
    </>
  );
}

/** One line of plain English for an event, e.g. "Maya Iyer sent Priya Raman an offer". */
function Sentence({ event, me }) {
  const who = <Names people={event.people} />;
  const many = event.people.length > 1;
  const actor = event.by && (event.by === me ? "You" : event.by);
  const round = event.round ? `the ${event.round}` : "the next round";
  switch (event.kind) {
    case "applied":
      return <>{who} applied</>;
    case "in_progress":
      return (
        <>
          {who} {many ? "were" : "was"} invited to {round}
        </>
      );
    case "test_submitted":
      return (
        <>
          {who} finished {round}
        </>
      );
    case "final_review":
      return <>{who} cleared every round</>;
    case "selected":
      return actor ? (
        <>
          {actor} selected {who}
        </>
      ) : (
        <>
          {who} {many ? "were" : "was"} selected
        </>
      );
    case "on_hold":
      return actor ? (
        <>
          {actor} put {who} on hold
        </>
      ) : (
        <>
          {who} {many ? "are" : "is"} on hold
        </>
      );
    case "rejected":
      return (
        <>
          {who} {many ? "weren't" : "wasn't"} selected
        </>
      );
    case "not_qualified":
      return (
        <>
          {who} didn't clear {round}
        </>
      );
    case "offered":
      return actor ? (
        <>
          {actor} sent {who} {many ? "offers" : "an offer"}
        </>
      ) : (
        <>
          {who} got {many ? "offers" : "an offer"}
        </>
      );
    case "hired":
      return (
        <>
          {who} accepted {many ? "their offers" : "the offer"}
        </>
      );
    case "offer_declined":
      return <>{who} declined the offer</>;
    case "withdrawn":
      return <>{who} withdrew</>;
    default:
      return (
        <>
          {who} moved to {APPLICATION_STATUS[event.kind]?.label.toLowerCase() ?? "a new stage"}
        </>
      );
  }
}

/** One face, or two overlapping in the same square for a group, so every row keeps the same lane. */
function Faces({ people }) {
  if (people.length === 1) return <Avatar name={people[0].name} src={people[0].avatar} size={36} />;
  const [a, b] = people;
  return (
    <span className="relative block size-9 shrink-0" aria-hidden>
      <span className="absolute top-0 left-0">
        <Avatar name={a.name} src={a.avatar} size={25} />
      </span>
      <span className="absolute right-0 bottom-0 rounded-full ring-2 ring-surface">
        <Avatar name={b.name} src={b.avatar} size={25} />
      </span>
    </span>
  );
}

/** What just happened across the company, a day at a time, with bursts folded into one line. */
/** `flush` drops the card padding, for when the feed sits inside an already padded section. */
export function ActivityFeed({ events, me, empty = "Nothing has happened yet.", flush }) {
  const pad = flush ? null : "px-6 pt-1 pb-6";
  if (!events.length) return <p className={clsx(pad, "text-[15px] text-ink-2")}>{empty}</p>;
  return (
    <div className={clsx("space-y-5", pad)}>
      {groupByDay(events).map((day) => (
        <section key={day.key}>
          <h4 className="text-[12px] leading-5 font-semibold tracking-[0.06em] text-ink-3 uppercase">
            {dayName(day.date)}
          </h4>
          <ul className="mt-1">
            {day.items.map((event, i) => {
              const single = event.people.length === 1;
              return (
                <li key={`${event.kind}-${event.application_id}-${i}`}>
                  <Link
                    to={single ? `/hr/applications/${event.application_id}` : `/hr/jobs/${event.job.id}`}
                    className="-mx-2 flex items-start gap-3 rounded-[14px] px-2 py-2 transition-colors hover:bg-fill/60"
                  >
                    <Faces people={event.people} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-[1.35] text-ink-2">
                        <Sentence event={event} me={me} />
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] text-ink-3">
                        {event.job.title} · {ago(event.at)}
                      </span>
                    </span>
                    {event.score != null && (
                      <span className="mt-1 inline-flex h-6 shrink-0 items-center rounded-full bg-fill px-2 text-[12px] font-semibold text-ink tabular-nums">
                        {event.score}%
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const FEED_WIDTHS = [
  ["w-[78%]", "w-40"],
  ["w-[64%]", "w-44"],
  ["w-[86%]", "w-36"],
  ["w-[58%]", "w-48"],
  ["w-[72%]", "w-40"],
];

/** The feed before it arrives: a day heading, then a face, a sentence and its detail line for each event. */
export function ActivityFeedSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-label="Loading" className="px-6 pt-1 pb-6">
      <Skeleton className="mt-1 h-3 w-14 !rounded-full" />
      <ul className="mt-2">
        {FEED_WIDTHS.slice(0, rows).map(([line, meta], i) => (
          <li key={i} className="-mx-2 flex items-start gap-3 px-2 py-2">
            <SkeletonCircle size={36} />
            <span className="min-w-0 flex-1 space-y-2 pt-1">
              <Skeleton className={clsx("h-3.5 !rounded-full", line)} />
              <Skeleton className={clsx("h-3 max-w-full !rounded-full", meta)} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
