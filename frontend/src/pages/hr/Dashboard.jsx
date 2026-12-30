import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Briefcase,
  CalendarClock,
  FileSignature,
  Plus,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { Link } from "react-router";

import { StatusBadge, useTitle } from "@/components/domain";
import { BarChart } from "@/components/hr/BarChart";
import { Avatar, ButtonLink, Card, CardHeader, EmptyState, PageHeader, Skeleton, StatTile } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { ago, dateTime, plural } from "@/lib/format";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HrDashboard() {
  useTitle("Dashboard");
  const user = useUser();
  const { data, isPending } = useQuery({
    queryKey: ["hr", "dashboard"],
    queryFn: () => api.get("/hr/dashboard/"),
  });

  const fresh = data && data.open_jobs + data.draft_jobs === 0;

  return (
    <>
      <PageHeader
        eyebrow={user.company?.name}
        title={`${greeting()}, ${user.first_name}.`}
        subtitle={
          data && !fresh
            ? `${plural(data.applicants_this_week, "new applicant")} this week and ${plural(data.final_review, "candidate")} waiting for your decision.`
            : "Here's what's happening with your hiring."
        }
        actions={
          <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
            New job
          </ButtonLink>
        }
      />

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[132px] rounded-card" />
          ))}
        </div>
      ) : fresh ? (
        <Card className="overflow-hidden">
          <div className="relative px-8 py-14 text-center sm:px-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_0%,var(--accent-soft),transparent)]"
            />
            <div className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-accent text-white shadow-float">
              <Sparkles className="size-7" />
            </div>
            <h2 className="relative mt-6 text-title-2">Let's post your first job</h2>
            <p className="relative mx-auto mt-2 max-w-md text-[17px] text-ink-2">
              Describe the role, design your rounds — aptitude, coding, live practical, interview — and SkillHire runs
              the whole process for you.
            </p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/hr/jobs/new" size="lg" iconRight={<ArrowRight className="size-4" />}>
                Create a job
              </ButtonLink>
              <ButtonLink to="/hr/team" size="lg" variant="secondary" icon={<UserPlus className="size-4" />}>
                Invite your team
              </ButtonLink>
            </div>
          </div>
        </Card>
      ) : (
        data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile
                label="Open jobs"
                value={data.open_jobs}
                icon={<Briefcase className="size-4" />}
                hint={data.draft_jobs ? `${plural(data.draft_jobs, "draft")} in progress` : "All published"}
              />
              <StatTile
                label="Applicants"
                value={data.applicants}
                tone="violet"
                icon={<Users className="size-4" />}
                hint={`+${data.applicants_this_week} this week`}
              />
              <StatTile
                label="In rounds"
                value={data.in_rounds}
                tone="warning"
                icon={<CalendarClock className="size-4" />}
                hint={`${data.final_review} in final review`}
              />
              <StatTile
                label="Hired"
                value={data.hired}
                tone="success"
                icon={<Award className="size-4" />}
                hint={`${plural(data.offers_sent, "offer")} sent`}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader title="Applicants" subtitle="Last 14 days" />
                <div className="px-6 pb-6 pt-4">
                  <BarChart data={data.series} />
                </div>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader
                  title="Upcoming sessions"
                  action={
                    <Link to="/hr/sessions" className="text-[14px] font-medium text-accent hover:underline">
                      All
                    </Link>
                  }
                />
                {data.upcoming_sessions.length ? (
                  <ul className="px-3 pb-3">
                    {data.upcoming_sessions.map((s) => (
                      <li key={s.id}>
                        <Link
                          to={`/hr/applications/${s.application_id}`}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-fill"
                        >
                          <div className="grid w-12 shrink-0 text-center">
                            <span className="text-[11px] font-semibold uppercase text-danger">
                              {new Date(s.scheduled_at).toLocaleDateString(undefined, { month: "short" })}
                            </span>
                            <span className="text-[20px] font-semibold leading-6 tabular-nums">
                              {new Date(s.scheduled_at).getDate()}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[15px] font-medium">{s.candidate}</div>
                            <div className="truncate text-[13px] text-ink-2">
                              {s.round} · {s.job}
                            </div>
                          </div>
                          <span className="text-[12px] text-ink-3">{dateTime(s.scheduled_at).split(", ").pop()}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    icon={<CalendarClock className="size-6" />}
                    title="Nothing scheduled"
                    body="Live rounds you schedule show up here."
                    className="!py-10"
                  />
                )}
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader
                  title="Recent applicants"
                  action={
                    <Link to="/hr/candidates" className="text-[14px] font-medium text-accent hover:underline">
                      See all
                    </Link>
                  }
                />
                {data.recent_applicants.length ? (
                  <ul className="divide-y divide-hairline px-6 pb-2">
                    {data.recent_applicants.map((a) => (
                      <li key={a.id}>
                        <Link
                          to={`/hr/applications/${a.id}`}
                          className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-fill"
                        >
                          <Avatar name={a.candidate} size={36} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[15px] font-medium">{a.candidate}</div>
                            <div className="truncate text-[13px] text-ink-2">
                              {a.job} · {ago(a.created_at)}
                            </div>
                          </div>
                          <StatusBadge status={a.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No applicants yet"
                    body="Share your published jobs to start receiving applications."
                    className="!py-10"
                  />
                )}
              </Card>

              <Card className="p-6 lg:col-span-2">
                <h3 className="text-title-3">Quick actions</h3>
                <div className="mt-4 grid gap-2">
                  {[
                    {
                      to: "/hr/jobs/new",
                      icon: <Plus />,
                      label: "Post a new job",
                      hint: "Describe the role and its rounds",
                    },
                    {
                      to: "/hr/jobs",
                      icon: <Briefcase />,
                      label: "Manage pipelines",
                      hint: "Start rounds, apply cutoffs",
                    },
                    {
                      to: "/hr/offers",
                      icon: <FileSignature />,
                      label: "Offers",
                      hint: "Track sent and accepted offers",
                    },
                    {
                      to: "/hr/team",
                      icon: <UserPlus />,
                      label: "Invite a teammate",
                      hint: "Recruiters and interviewers",
                    },
                  ].map((a) => (
                    <Link
                      key={a.to}
                      to={a.to}
                      className="group flex items-center gap-3 rounded-2xl bg-fill/60 px-4 py-3 transition-colors hover:bg-fill"
                    >
                      <span className="grid size-9 place-items-center rounded-xl bg-surface text-accent shadow-card [&>svg]:size-4">
                        {a.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium">{a.label}</span>
                        <span className="block text-[13px] text-ink-2">{a.hint}</span>
                      </span>
                      <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        )
      )}
    </>
  );
}
