import { keepPreviousData, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { AlertTriangle, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { StatusBadge, useTitle } from "@/components/domain";
import { Avatar, Button, Card, EmptyState, FilterSelect, PageHeader, SearchField, Skeleton, SkeletonCircle } from "@/components/ui";
import { api, qs } from "@/lib/api";
import { ago, APPLICATION_STATUS } from "@/lib/format";

const PAGE_SIZE = 20;

export default function HrCandidates() {
  useTitle("Candidates");
  const [params, setParams] = useSearchParams();
  const job = params.get("job") ?? "";
  const status = params.get("status") ?? "";
  const page = Number(params.get("page") ?? 1);
  const [search, setSearch] = useState(params.get("search") ?? "");

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  // Debounce typing into the URL; the latest params are read when the timer fires.
  const commitSearch = useEffectEvent(() => {
    if ((params.get("search") ?? "") !== search) set("search", search);
  });
  useEffect(() => {
    const t = window.setTimeout(() => commitSearch(), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const jobs = useQuery({
    queryKey: ["hr", "jobs", "options"],
    queryFn: () => api.get("/hr/jobs/?page_size=100"),
  });

  const list = useQuery({
    queryKey: ["hr", "applications", { job, status, page, search: params.get("search") }],
    queryFn: () =>
      api.get(
        `/hr/applications/${qs({ job, status, page, page_size: PAGE_SIZE, search: params.get("search"), ordering: "-created_at" })}`,
      ),
    placeholderData: keepPreviousData,
  });

  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / PAGE_SIZE)) : 1;
  const filtered = !!(job || status || params.get("search"));

  return (
    <>
      <PageHeader title="Candidates" />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchField value={search} onChange={setSearch} placeholder="Search name or email" className="w-full sm:w-72" />
        <FilterSelect
          label="Job"
          value={job}
          onChange={(v) => set("job", String(v))}
          options={[
            { value: "", label: "All jobs" },
            ...(jobs.data?.results ?? []).map((j) => ({ value: String(j.id), label: j.title })),
          ]}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => set("status", v)}
          options={[
            { value: "", label: "Any status" },
            ...Object.keys(APPLICATION_STATUS).map((s) => ({ value: s, label: APPLICATION_STATUS[s].label })),
          ]}
        />
        {list.data && (
          <span className="ml-auto text-[14px] text-ink-2 tabular-nums max-sm:hidden">{list.data.count} people</span>
        )}
      </div>

      <Card className="overflow-hidden">
        {list.isPending ? (
          <CandidatesSkeleton />
        ) : !list.data?.results.length ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title={filtered ? "No candidates match" : "No candidates yet"}
            body={
              filtered ? "Try a different job, status or search." : "Applications to your published jobs appear here."
            }
            action={
              filtered ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setParams({});
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left [&_td:not(:first-child)]:whitespace-nowrap [&_th]:whitespace-nowrap">
              <Head />
              <tbody className="divide-y divide-hairline">
                {list.data.results.map((a) => {
                  const scored = [...a.progress].reverse().find((p) => p.percentage !== null);
                  return (
                    <tr key={a.id} className="group relative transition-colors hover:bg-fill/60">
                      <td className="px-6 py-3.5">
                        <Link
                          to={`/hr/applications/${a.id}`}
                          className="flex items-center gap-3 after:absolute after:inset-0"
                        >
                          <Avatar name={a.candidate.name} src={a.candidate.avatar} size={38} />
                          <span className="min-w-0">
                            <span className="block truncate text-[15px] font-medium">{a.candidate.name}</span>
                            <span className="block truncate text-[13px] text-ink-2">
                              {a.candidate.headline || a.candidate.email}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3.5 text-[14px] text-ink-2">{a.current_round_title ?? "—"}</td>
                      <td className="px-3 py-3.5">
                        {scored ? (
                          <span className="text-[14px] tabular-nums">
                            <span className="font-semibold">{Number(scored.percentage).toFixed(0)}%</span>
                            <span className="text-ink-3"> · {scored.round_title}</span>
                          </span>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                        {a.flags > 0 && (
                          <span className="ml-2 inline-flex items-center gap-1 text-[12px] text-warning">
                            <AlertTriangle className="size-3" />
                            {a.flags}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right text-[13px] text-ink-3">{ago(a.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.data && list.data.count > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-hairline px-6 py-3 text-[13px] text-ink-2">
            <span>
              Page {page} of {pages} · {list.data.count} candidates
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<ChevronLeft className="size-4" />}
                disabled={page <= 1}
                onClick={() => set("page", String(page - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                iconRight={<ChevronRight className="size-4" />}
                disabled={page >= pages}
                onClick={() => set("page", String(page + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}

function Head() {
  return (
    <thead>
      <tr className="border-b border-hairline text-[12px] font-medium text-ink-2">
        <th className="px-6 py-3 font-medium">Candidate</th>
        <th className="px-3 py-3 font-medium">Stage</th>
        <th className="px-3 py-3 font-medium">Latest score</th>
        <th className="px-3 py-3 font-medium">Status</th>
        <th className="px-6 py-3 text-right font-medium">Applied</th>
      </tr>
    </thead>
  );
}

/* Name, headline, stage, score and applied widths per placeholder row, so they read like different people. */
const ROWS = [
  ["w-28", "w-44", "w-24", "w-24", "w-16"],
  ["w-24", "w-52", "w-4", "w-4", "w-12"],
  ["w-32", "w-36", "w-28", "w-28", "w-16"],
  ["w-20", "w-48", "w-24", "w-4", "w-14"],
  ["w-28", "w-40", "w-4", "w-24", "w-16"],
  ["w-24", "w-44", "w-28", "w-4", "w-12"],
];

/** The candidates table with its real headings, and placeholder rows in the same cells as real ones. */
function CandidatesSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left [&_td:not(:first-child)]:whitespace-nowrap [&_th]:whitespace-nowrap">
        <Head />
        <tbody className="divide-y divide-hairline">
          {ROWS.map(([name, line, stage, score, when], i) => (
            <tr key={i}>
              <td className="px-6 py-3.5">
                <div className="flex items-center gap-3">
                  <SkeletonCircle size={38} />
                  <div className="min-w-0 space-y-2">
                    <Skeleton className={clsx("h-3.5 !rounded-full", name)} />
                    <Skeleton className={clsx("h-3 !rounded-full", line)} />
                  </div>
                </div>
              </td>
              <td className="px-3 py-3.5">
                <Skeleton className={clsx("h-3 !rounded-full", stage)} />
              </td>
              <td className="px-3 py-3.5">
                <Skeleton className={clsx("h-3 !rounded-full", score)} />
              </td>
              <td className="px-3 py-3.5">
                <Skeleton className="h-6 w-[84px] !rounded-full" />
              </td>
              <td className="px-6 py-3.5">
                <Skeleton className={clsx("ml-auto h-3 !rounded-full", when)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
