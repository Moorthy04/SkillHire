import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { format, isToday, isTomorrow } from "date-fns";
import { CalendarClock, Video } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";

import { RoundIcon, useTitle } from "@/components/domain";
import { Avatar, Badge, ButtonLink, Card, EmptyState, PageHeader, Segmented, Skeleton, Switch } from "@/components/ui";
import { api, qs } from "@/lib/api";

const STATUS = {
  scheduled: { label: "Scheduled", tone: "accent" },
  completed: { label: "Scored", tone: "success" },
  no_show: { label: "No-show", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

function dayLabel(d) {
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  return format(d, "EEEE, d MMMM");
}

export default function HrSessions() {
  useTitle("Live sessions");
  const [view, setView] = useState("upcoming");
  const [mine, setMine] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const { data, isPending } = useQuery({
    queryKey: ["hr", "sessions", view, mine],
    queryFn: () =>
      api.get(
        `/hr/sessions/${qs({
          upcoming: view === "upcoming" ? 1 : undefined,
          mine: mine ? 1 : undefined,
          page_size: 100,
          ordering: view === "upcoming" ? "scheduled_at" : "-scheduled_at",
        })}`,
      ),
    refetchInterval: 60_000,
  });

  const groups = useMemo(() => {
    const rows = (data?.results ?? []).filter((s) =>
      view === "upcoming" ? s.status === "scheduled" : s.status !== "scheduled" || new Date(s.ends_at).getTime() < now,
    );
    const map = new Map();
    for (const s of rows) {
      const key = format(new Date(s.scheduled_at), "yyyy-MM-dd");
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [data, view, now]);

  return (
    <>
      <PageHeader title="Live sessions" subtitle="Screen-share practicals and one-on-one interviews, on video." />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "upcoming", label: "Upcoming" },
            { value: "past", label: "Past" },
          ]}
        />
        <Switch checked={mine} onChange={setMine} label="Only my interviews" className="w-64" />
      </div>

      {isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-card" />
          ))}
        </div>
      ) : !groups.length ? (
        <Card>
          <EmptyState
            icon={<CalendarClock className="size-6" />}
            title={view === "upcoming" ? "No sessions coming up" : "No past sessions"}
            body={
              view === "upcoming"
                ? "Start a live round from a job's pipeline and schedule candidates into it."
                : undefined
            }
            action={
              view === "upcoming" ? (
                <ButtonLink to="/hr/jobs" variant="secondary">
                  Go to jobs
                </ButtonLink>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {groups.map(([day, sessions]) => (
            <section key={day}>
              <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-ink-3">
                {dayLabel(new Date(day))}
              </h2>
              <Card className="divide-y divide-hairline overflow-hidden">
                {sessions.map((s) => {
                  const start = new Date(s.scheduled_at).getTime();
                  const live =
                    s.status === "scheduled" &&
                    now >= start - 10 * 60_000 &&
                    now <= new Date(s.ends_at).getTime() + 30 * 60_000;
                  const status = STATUS[s.status];
                  return (
                    <div key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                      <div className="w-20 shrink-0">
                        <div className="text-[17px] font-semibold tabular-nums">
                          {format(new Date(s.scheduled_at), "h:mm")}
                        </div>
                        <div className="text-[12px] text-ink-3">
                          {format(new Date(s.scheduled_at), "a")} · {s.duration_minutes}m
                        </div>
                      </div>
                      <RoundIcon type={s.round_type} />
                      <Link
                        to={`/hr/applications/${s.application}`}
                        className="flex min-w-[200px] flex-1 items-center gap-3"
                      >
                        <Avatar name={s.candidate.name} size={36} />
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-medium hover:underline">
                            {s.candidate.name}
                          </span>
                          <span className="block truncate text-[13px] text-ink-2">
                            {s.round_title} · {s.job_title}
                          </span>
                        </span>
                      </Link>
                      <span className="w-36 truncate text-[13px] text-ink-2">
                        {s.interviewer_name ?? "No interviewer"}
                      </span>
                      <div className="flex w-40 justify-end">
                        {live ? (
                          <ButtonLink to={`/hr/sessions/${s.id}/room`} size="sm" icon={<Video className="size-4" />}>
                            Join now
                          </ButtonLink>
                        ) : s.status === "scheduled" ? (
                          <ButtonLink to={`/hr/sessions/${s.id}/room`} size="sm" variant="secondary">
                            Open room
                          </ButtonLink>
                        ) : (
                          <Badge tone={status.tone} className={clsx(s.status === "completed" && "tabular-nums")}>
                            {s.status === "completed" && s.total_score !== null
                              ? `${Number(s.total_score)}/${Number(s.max_score)} · `
                              : ""}
                            {status.label}
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
