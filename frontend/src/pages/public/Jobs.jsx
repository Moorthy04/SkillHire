import { useInfiniteQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, ChevronDown, MapPin, Search, SearchX, X } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { useSearchParams } from "react-router";

import { JobCardOutline } from "@/components/candidate/outlines";
import { JobCard, useTitle } from "@/components/domain";
import { Reveal } from "@/components/site/Reveal";
import { Button, EmptyState, Menu, Skeleton } from "@/components/ui";
import { api, qs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { EMPLOYMENT, plural, WORK_MODE } from "@/lib/format";

const ORDERING = [
  { value: "-published_at", label: "Newest first" },
  { value: "deadline", label: "Closing soon" },
  { value: "-salary_max", label: "Highest pay" },
];

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-[background-color,color,scale] focus-ring active:scale-[0.96]",
        active ? "bg-ink text-canvas" : "bg-fill text-ink hover:bg-fill-2",
      )}
    >
      {children}
    </button>
  );
}

function ClearButton({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid size-6 shrink-0 place-items-center rounded-full bg-ink-3/50 text-surface transition-colors hover:bg-ink-3"
      aria-label={label}
    >
      <X className="size-3.5" strokeWidth={3} />
    </button>
  );
}

export default function PublicJobs() {
  useTitle("Find jobs");
  const { user } = useAuth();
  const candidate = user?.role === "candidate";
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const location = params.get("location") ?? "";
  const workMode = params.get("work_mode") ?? "";
  const employment = params.get("employment_type") ?? "";
  const ordering = params.get("ordering") ?? "-published_at";
  const [text, setText] = useState(search);
  const [place, setPlace] = useState(location);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  // Debounce typing into the URL; the latest params are read when the timer fires.
  const commitText = useEffectEvent(() => {
    if (text !== search || place !== location)
      update({ search: text.trim() || null, location: place.trim() || null });
  });
  useEffect(() => {
    const t = window.setTimeout(() => commitText(), 300);
    return () => window.clearTimeout(t);
  }, [text, place]);

  const filters = { search, location, work_mode: workMode, employment_type: employment, ordering };
  const query = useInfiniteQuery({
    queryKey: ["jobs", "list", filters],
    queryFn: ({ pageParam }) => api.get(`/jobs/${qs({ ...filters, page: pageParam })}`),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  });
  const jobs = query.data?.pages.flatMap((p) => p.results) ?? [];
  const count = query.data?.pages[0]?.count ?? 0;
  const hasFilters = !!(search || location || workMode || employment);

  return (
    <div>
      <Reveal y={12} className="mb-8">
        <h1 className="text-title-1">Jobs</h1>
      </Reveal>

      <div className="card flex flex-col gap-1 p-2 transition-shadow focus-within:shadow-lift sm:h-16 sm:flex-row sm:items-center sm:gap-0 sm:rounded-full">
        <label className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full px-4">
          <Search className="size-5 shrink-0 text-ink-3" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Role, company or skill"
            aria-label="Search roles, companies or skills"
            className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-3"
          />
          {text && <ClearButton onClick={() => setText("")} label="Clear search" />}
        </label>
        <span className="mx-2 hidden h-7 w-px bg-hairline sm:block" />
        <span className="mx-4 h-px bg-hairline sm:hidden" />
        <label className="flex h-12 items-center gap-3 rounded-full px-4 sm:w-64">
          <MapPin className="size-5 shrink-0 text-ink-3" />
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Anywhere"
            aria-label="Location"
            className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-3"
          />
          {place && <ClearButton onClick={() => setPlace("")} label="Clear location" />}
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {Object.keys(WORK_MODE).map((m) => (
          <Chip key={m} active={workMode === m} onClick={() => update({ work_mode: workMode === m ? null : m })}>
            {WORK_MODE[m]}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px bg-hairline" />
        {Object.keys(EMPLOYMENT).map((t) => (
          <Chip
            key={t}
            active={employment === t}
            onClick={() => update({ employment_type: employment === t ? null : t })}
          >
            {EMPLOYMENT[t]}
          </Chip>
        ))}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setText("");
              setPlace("");
              setParams(ordering !== "-published_at" ? { ordering } : {}, { replace: true });
            }}
            className="ml-1 text-[14px] font-medium text-accent hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <div className="mt-10 mb-4 flex items-center justify-between gap-3">
        <span className="text-[15px] font-medium text-ink-2" aria-live="polite">
          {query.isPending ? (
            <span className="flex h-[22px] items-center">
              <Skeleton className="h-3.5 w-24 !rounded-full" />
            </span>
          ) : (
            plural(count, "open role")
          )}
        </span>
        <Menu
          trigger={(p) => (
            <button
              type="button"
              className="flex h-9 items-center gap-1 rounded-full px-3 text-[14px] font-medium text-ink-2 transition-colors hover:bg-fill hover:text-ink"
              {...p}
            >
              {ORDERING.find((o) => o.value === ordering)?.label}
              <ChevronDown className="size-4" />
            </button>
          )}
          items={ORDERING.map((o) => ({
            label: o.label,
            icon: o.value === ordering ? <Check /> : <span className="block size-4" />,
            onClick: () => update({ ordering: o.value === "-published_at" ? null : o.value }),
          }))}
        />
      </div>

      {query.isPending ? (
        <div role="status" aria-label="Loading" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <JobCardOutline key={i} index={i} bookmark={candidate} />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<SearchX className="size-6" />}
            title={hasFilters ? "No roles match those filters" : "No open roles yet"}
            body={
              hasFilters
                ? "Try a broader search, or clear a filter or two."
                : "New jobs appear here as soon as verified companies publish them."
            }
            action={
              hasFilters ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setText("");
                    setPlace("");
                    setParams({}, { replace: true });
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {jobs.map((job, i) => (
              <Reveal key={job.id} y={16} delay={Math.min(i % 20, 8) * 0.03} className="flex">
                <JobCard job={job} className="w-full" />
              </Reveal>
            ))}
          </div>
          {query.hasNextPage && (
            <div className="mt-10 flex justify-center">
              <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
                Show more roles
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
