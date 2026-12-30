import { useInfiniteQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { MapPin, Search, SearchX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { JobCard, JobCardSkeleton, useTitle } from "@/components/domain";
import { Reveal } from "@/components/site/Reveal";
import { Button, EmptyState, Input, Select } from "@/components/ui";
import { api, qs } from "@/lib/api";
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
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium transition-colors focus-ring",
        active ? "border-transparent bg-ink text-canvas" : "border-hairline bg-surface text-ink-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

export default function PublicJobs() {
  useTitle("Find jobs");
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

  // Debounce typing into the URL.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (text !== search || place !== location)
        update({ search: text.trim() || null, location: place.trim() || null });
    }, 300);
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
        <h1 className="text-title-1">Find your next role</h1>
        <p className="mt-2 text-[17px] text-ink-2">
          Every job here runs its whole process on SkillHire — you'll always know what's next.
        </p>
      </Reveal>

      <div className="grid gap-3 md:grid-cols-[1fr_280px_220px]">
        <Input
          label="Search roles, companies or skills"
          leading={<Search className="size-[18px]" />}
          value={text}
          onChange={(e) => setText(e.target.value)}
          trailing={
            text && (
              <button
                type="button"
                onClick={() => setText("")}
                className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-fill"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )
          }
        />
        <Input
          label="Location"
          leading={<MapPin className="size-[18px]" />}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
        />
        <Select
          label="Sort by"
          value={ordering}
          onChange={(v) => update({ ordering: v === "-published_at" ? null : v })}
          options={ORDERING}
        />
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
            Clear all
          </button>
        )}
      </div>

      <div className="mb-4 mt-8 text-[14px] text-ink-2" aria-live="polite">
        {query.isPending ? " " : plural(count, "role")}
      </div>

      {query.isPending ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <JobCardSkeleton key={i} />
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
