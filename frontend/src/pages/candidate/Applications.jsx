import { useQuery } from "@tanstack/react-query";
import { Briefcase, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { ACTIVE, StageStepper } from "@/components/candidate/shared";
import { StatusBadge, useTitle } from "@/components/domain";
import { Badge, ButtonLink, Card, EmptyState, OrgLogo, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { date } from "@/lib/format";

export default function CandidateApplications() {
  useTitle("Applications");
  const [tab, setTab] = useState("active");
  const query = useQuery({
    queryKey: ["candidate", "applications"],
    queryFn: () => api.get("/applications/?page_size=100"),
  });
  const all = query.data?.results ?? [];
  const active = all.filter((a) => ACTIVE.includes(a.status));
  const closed = all.filter((a) => !ACTIVE.includes(a.status));
  const list = tab === "active" ? active : closed;

  return (
    <div>
      <PageHeader
        title="Applications"
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "active", label: "Active", count: query.isPending ? undefined : active.length },
              { value: "closed", label: "Closed", count: query.isPending ? undefined : closed.length },
            ]}
          />
        }
      />
      {query.isPending ? (
        <ApplicationsSkeleton />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Briefcase className="size-6" />}
            title={tab === "active" ? "No active applications" : "Nothing closed yet"}
            body={
              tab === "active"
                ? "Find a role you love and apply in a couple of minutes."
                : "Finished applications will appear here."
            }
            action={tab === "active" ? <ButtonLink to="/jobs">Browse jobs</ButtonLink> : undefined}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <Link
              key={a.id}
              to={`/applications/${a.id}`}
              className="card group grid gap-5 p-5 transition-shadow hover:shadow-float sm:grid-cols-[1fr_240px_auto] sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-4">
                <OrgLogo name={a.job.company.name} src={a.job.company.logo} size={48} />
                <div className="min-w-0">
                  <div className="truncate text-headline">{a.job.title}</div>
                  <div className="truncate text-[13px] text-ink-2">
                    {a.job.company.name} · Applied {date(a.created_at)}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={a.status} />
                    {a.current_round && a.status === "in_progress" && (
                      <span className="text-[13px] text-ink-2">
                        Round {a.current_round.order} · {a.current_round.title}
                      </span>
                    )}
                    {a.has_offer && <Badge tone="success">Offer received</Badge>}
                  </div>
                </div>
              </div>
              <StageStepper status={a.status} />
              <ChevronRight className="hidden size-5 text-ink-3 transition-transform group-hover:translate-x-0.5 sm:block" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Application rows in outline: logo, title, company line, status badge, the four-stage rail and the chevron. */
function ApplicationsSkeleton() {
  const rows = [
    ["w-1/2", "w-2/3", "w-20", "w-32"],
    ["w-2/5", "w-3/5", "w-24", null],
    ["w-3/5", "w-1/2", "w-20", "w-28"],
  ];
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {rows.map(([title, meta, badge, round], i) => (
        <div key={i} className="card grid gap-5 p-5 sm:grid-cols-[1fr_240px_auto] sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
            <div className="min-w-0 flex-1">
              <div className="flex h-5 items-center">
                <Skeleton className={`h-3.5 ${title} !rounded-full`} />
              </div>
              <div className="flex h-[18px] items-center">
                <Skeleton className={`h-3 ${meta} !rounded-full`} />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Skeleton className={`h-6 ${badge} !rounded-full`} />
                {round && <Skeleton className={`h-3 ${round} !rounded-full`} />}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((s) => (
              <div key={s} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="h-1 rounded-full bg-fill-2" />
                <span className="flex h-[15px] items-center">
                  <Skeleton className="h-2 w-10 !rounded-full" />
                </span>
              </div>
            ))}
          </div>
          <Skeleton className="hidden size-5 !rounded-md sm:block" />
        </div>
      ))}
    </div>
  );
}
