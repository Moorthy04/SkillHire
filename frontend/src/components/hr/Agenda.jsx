import clsx from "clsx";
import { Timer } from "lucide-react";
import { Link } from "react-router";

import { Avatar, ButtonLink, IconTile, Skeleton, SkeletonCircle } from "@/components/ui";
import { dayName, groupByDay, timeOfDay } from "@/lib/format";

/** Apple Calendar's icon: the month on a red band, the day underneath. */
export function DateTile({ date, className }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "grid w-12 shrink-0 overflow-hidden rounded-[12px] bg-surface text-center shadow-card dark:bg-elevated",
        className,
      )}
    >
      <span className="bg-[#ff3b30] py-px text-[10px] leading-4 font-bold tracking-[0.06em] text-white uppercase">
        {date.toLocaleDateString(undefined, { month: "short" })}
      </span>
      <span className="pt-0.5 pb-1 text-[20px] leading-6 font-semibold tracking-[-0.02em] tabular-nums">
        {date.getDate()}
      </span>
    </span>
  );
}

/** Whether a session is close enough to start (or still running) that joining makes sense. */
function joinable(item) {
  const start = new Date(item.at).getTime();
  const now = Date.now();
  return now >= start - 10 * 60_000 && now <= start + item.minutes * 60_000;
}

/**
 * What's booked, a day at a time: live sessions with who and when, and the moment each test window closes.
 */
/** `flush` drops the card padding, for when the agenda sits inside an already padded section. */
export function Agenda({ items, empty = "Nothing booked for the next two weeks.", showInterviewer = true, flush }) {
  const pad = flush ? null : "px-6 pt-1 pb-6";
  if (!items.length) return <p className={clsx(pad, "text-[15px] text-ink-2")}>{empty}</p>;
  return (
    <ol className={clsx("space-y-5", pad)}>
      {groupByDay(items).map((day) => (
        <li key={day.key} className="flex items-start gap-4">
          <DateTile date={day.date} className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-5 font-semibold text-ink-2">{dayName(day.date)}</p>
            <ul className="mt-1">
              {day.items.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  {item.kind === "session" ? (
                    <SessionRow item={item} showInterviewer={showInterviewer} />
                  ) : (
                    <ClosesRow item={item} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The agenda before it arrives: date tiles down the side, a time, a face and two lines for each session. */
export function AgendaSkeleton({ days = [2, 1] }) {
  return (
    <ol role="status" aria-label="Loading" className="space-y-5 px-6 pt-1 pb-6">
      {days.map((count, d) => (
        <li key={d} className="flex items-start gap-4">
          <span className="mt-0.5 grid w-12 shrink-0 overflow-hidden rounded-[12px] bg-surface shadow-card dark:bg-elevated">
            <span className="h-[18px] bg-[#ff3b30]/80" />
            <span className="grid h-[30px] place-items-center">
              <Skeleton className="h-4 w-5 !rounded-md" />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <Skeleton className="mt-1 h-3 w-20 !rounded-full" />
            <ul className="mt-2">
              {Array.from({ length: count }, (_, i) => (
                <li key={i} className="-mx-2 flex items-center gap-3 px-2 py-2">
                  <span className="w-[66px] shrink-0">
                    <Skeleton className="h-3.5 w-[54px] !rounded-full" />
                  </span>
                  <SkeletonCircle size={32} />
                  <span className="min-w-0 flex-1 space-y-2">
                    <Skeleton className={clsx("h-3.5 !rounded-full", i % 2 ? "w-28" : "w-36")} />
                    <Skeleton className={clsx("h-3 !rounded-full", i % 2 ? "w-44" : "w-52", "max-w-full")} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}

const ROW = "relative -mx-2 flex items-center gap-3 rounded-[14px] px-2 py-2 transition-colors hover:bg-fill/60";

function SessionRow({ item, showInterviewer }) {
  const detail = [item.round.title, showInterviewer && (item.interviewer ?? "No interviewer yet")].filter(Boolean);
  return (
    <div className={ROW}>
      <span className="w-[66px] shrink-0 text-[14px] font-semibold tabular-nums">{timeOfDay(item.at)}</span>
      <Avatar name={item.person.name} src={item.person.avatar} size={32} />
      <span className="min-w-0 flex-1">
        <Link
          to={`/hr/applications/${item.application_id}`}
          className="line-clamp-2 block text-[15px] leading-[1.35] font-medium after:absolute after:inset-0 after:rounded-[14px]"
        >
          {item.person.name}
        </Link>
        <span className="block truncate text-[13px] text-ink-2">{detail.join(" · ")}</span>
      </span>
      {joinable(item) && (
        <ButtonLink to={`/hr/sessions/${item.id}/room`} size="sm" className="relative z-10">
          Join
        </ButtonLink>
      )}
    </div>
  );
}

function ClosesRow({ item }) {
  return (
    <Link to={`/hr/rounds/${item.round.id}/results`} className={ROW}>
      <span className="w-[66px] shrink-0 text-[14px] font-semibold tabular-nums">{timeOfDay(item.at)}</span>
      <IconTile icon={<Timer />} gradient="from-[#64d2ff] to-[#30b0c7]" size={32} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[15px] leading-[1.35] font-medium">{item.round.title} closes</span>
        <span className="block truncate text-[13px] text-ink-2">{item.job.title}</span>
      </span>
    </Link>
  );
}
