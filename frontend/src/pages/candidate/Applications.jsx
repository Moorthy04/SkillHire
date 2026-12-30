import { useQuery } from "@tanstack/react-query";
import { Briefcase, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { ACTIVE, StageStepper } from "@/components/candidate/shared";
import { StatusBadge, useTitle } from "@/components/domain";
import { Badge, ButtonLink, Card, EmptyState, OrgLogo, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { date, ROUND_TYPE } from "@/lib/format";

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
        subtitle="Every round, result and offer, in one place."
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "active", label: "Active", count: active.length },
              { value: "closed", label: "Closed", count: closed.length },
            ]}
          />
        }
      />
      {query.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-card" />
          ))}
        </div>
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
                        Round {a.current_round.order} · {ROUND_TYPE[a.current_round.round_type]}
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
