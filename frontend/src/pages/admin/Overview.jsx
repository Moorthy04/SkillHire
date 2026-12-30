import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";

import { useTitle } from "@/components/domain";
import { ButtonLink, Card, CardHeader, PageHeader, ProgressBar, Skeleton, StatStrip } from "@/components/ui";
import { api } from "@/lib/api";

const sum = (o = {}) => Object.values(o).reduce((a, b) => a + b, 0);

function Breakdown({ title, data, labels, tones, action }) {
  const total = sum(data) || 1;
  return (
    <Card>
      <CardHeader title={title} action={action} />
      <ul className="space-y-4 px-6 pb-6">
        {Object.entries(labels).map(([key, label]) => (
          <li key={key}>
            <div className="mb-1.5 flex justify-between text-[14px]">
              <span className="text-ink-2">{label}</span>
              <span className="font-medium tabular-nums">{data[key] ?? 0}</span>
            </div>
            <ProgressBar value={(100 * (data[key] ?? 0)) / total} tone={tones[key]} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

const VERIFY_LABELS = { pending: "Pending review", verified: "Verified", rejected: "Rejected" };
const VERIFY_TONES = { pending: "warning", verified: "success", rejected: "danger" };

export default function AdminOverview() {
  useTitle("Platform overview");
  const { data: s } = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get("/admin/stats/") });
  const pending = s?.companies.pending ?? 0;

  return (
    <div>
      <PageHeader title="Platform overview" />
      {pending > 0 && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5 pl-6">
          <div className="flex items-center gap-3">
            <span className="size-2 rounded-full bg-warning" />
            <div className="text-headline">
              {pending} {pending === 1 ? "company is" : "companies are"} waiting for review
            </div>
          </div>
          <ButtonLink to="/admin/companies" size="sm" iconRight={<ArrowRight className="size-4" />}>
            Review
          </ButtonLink>
        </Card>
      )}
      {s ? (
        <StatStrip
          items={[
            { label: "Users", value: s.users, hint: `+${s.new_users_this_week} this week`, to: "/admin/users" },
            { label: "Companies", value: sum(s.companies), hint: `${s.companies.verified ?? 0} verified`, to: "/admin/companies" },
            { label: "Live jobs", value: s.jobs.published ?? 0, hint: `of ${sum(s.jobs)}`, to: "/admin/jobs" },
            { label: "Applications", value: s.applications },
            { label: "Hired", value: s.hired, tone: s.hired ? "success" : undefined },
          ]}
        />
      ) : (
        <Skeleton className="h-[108px] !rounded-card" />
      )}
      {s && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Breakdown
            title="People"
            data={s.roles}
            labels={{ candidate: "Candidates", hr: "Recruiters", super_admin: "Admins" }}
            tones={{ candidate: "accent", hr: "violet", super_admin: "neutral" }}
            action={
              <ButtonLink to="/admin/users" size="sm" variant="ghost" iconRight={<ArrowRight className="size-4" />}>
                Users
              </ButtonLink>
            }
          />
          <Breakdown
            title="Companies"
            data={s.companies}
            labels={VERIFY_LABELS}
            tones={VERIFY_TONES}
            action={
              <ButtonLink to="/admin/companies" size="sm" variant="ghost" iconRight={<ArrowRight className="size-4" />}>
                Review
              </ButtonLink>
            }
          />
          <Breakdown
            title="Jobs"
            data={s.jobs}
            labels={{ draft: "Drafts", published: "Published", closed: "Closed" }}
            tones={{ draft: "neutral", published: "success", closed: "danger" }}
            action={
              <ButtonLink to="/admin/jobs" size="sm" variant="ghost" iconRight={<ArrowRight className="size-4" />}>
                Jobs
              </ButtonLink>
            }
          />
        </div>
      )}
    </div>
  );
}
