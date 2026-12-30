import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowRight, ChevronRight, Plus, Sparkles, UserPlus } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { RoundIcon, StatusBadge, useTitle } from "@/components/domain";
import { BarChart } from "@/components/hr/BarChart";
import { Avatar, ButtonLink, Card, PageHeader, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { ago, plural, untilDeadline } from "@/lib/format";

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
  const jobs = useQuery({ queryKey: ["hr", "jobs"], queryFn: () => api.get("/hr/jobs/?page_size=200") });
  const live = (jobs.data?.results ?? []).filter((j) => j.status === "published");

  const fresh = data && data.open_jobs + data.draft_jobs === 0;

  return (
    <>
      <PageHeader
        eyebrow={user.company?.name}
        title={`${greeting()}, ${user.first_name.split(" ")[0]}.`}
        subtitle={
          data && !fresh
            ? `${plural(data.applicants_this_week, "new applicant")} this week. ${
                data.final_review ? `${plural(data.final_review, "candidate")} waiting on you.` : "Nobody waiting on a decision."
              }`
            : undefined
        }
        actions={
          <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
            New job
          </ButtonLink>
        }
      />

      {isPending ? (
        <div className="space-y-6">
          <Skeleton className="h-[124px] !rounded-card" />
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <Skeleton className="h-80 !rounded-card" />
            <Skeleton className="h-80 !rounded-card" />
          </div>
        </div>
      ) : fresh ? (
        <FirstJob />
      ) : (
        data && (
          <div className="space-y-6">
            <Funnel data={data} />
            <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
              <div className="space-y-6">
                <LiveJobs jobs={live} loading={jobs.isPending} />
                <Card className="p-6">
                  <div className="mb-5 flex items-baseline justify-between">
                    <h2 className="text-title-3">Applications</h2>
                    <span className="text-[13px] text-ink-2">Last 14 days</span>
                  </div>
                  <BarChart data={data.series} height={140} />
                </Card>
              </div>
              <div className="space-y-6">
                <Sessions sessions={data.upcoming_sessions} />
                <Recent applicants={data.recent_applicants} />
              </div>
            </div>
          </div>
        )
      )}
    </>
  );
}

function FirstJob() {
  return (
    <Card className="overflow-hidden">
      <div className="relative px-8 py-16 text-center sm:px-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_0%,var(--accent-soft),transparent)]"
        />
        <div className="relative mx-auto grid size-16 place-items-center rounded-[20px] bg-gradient-to-br from-[#2997ff] to-[#5e5ce6] text-white shadow-float">
          <Sparkles className="size-7" />
        </div>
        <h2 className="relative mt-6 text-title-1">Post your first job</h2>
        <p className="relative mx-auto mt-3 max-w-md text-[17px] leading-[1.5] text-ink-2">
          Describe the role, set its rounds and publish. SkillHire runs the rest.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/hr/jobs/new" size="lg" iconRight={<ArrowRight className="size-4" />}>
            New job
          </ButtonLink>
          <ButtonLink to="/hr/team" size="lg" variant="secondary" icon={<UserPlus className="size-4" />}>
            Invite your team
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}

/** The whole company's hiring as one left-to-right flow, each number a link to the people behind it. */
function Funnel({ data }) {
  const steps = [
    { label: "Applicants", value: data.applicants, to: "/hr/candidates", hint: `+${data.applicants_this_week} this week` },
    { label: "In rounds", value: data.in_rounds, to: "/hr/candidates?status=in_progress" },
    {
      label: "Final review",
      value: data.final_review,
      to: "/hr/candidates?status=final_review",
      attention: data.final_review > 0,
    },
    { label: "Offers sent", value: data.offers_sent, to: "/hr/offers" },
    { label: "Hired", value: data.hired, to: "/hr/offers", success: true },
  ];
  return (
    <Card className="p-2">
      <ol className="grid grid-cols-2 sm:grid-cols-5">
        {steps.map((s, i) => (
          <li key={s.label} className="relative">
            <Link to={s.to} className="group block rounded-[16px] px-4 py-3.5 transition-colors hover:bg-fill/60 sm:px-5 sm:py-4">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
                {s.attention && <span className="size-1.5 rounded-full bg-violet" />}
                {s.label}
              </div>
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", bounce: 0, duration: 0.5, delay: i * 0.05 }}
                className={clsx(
                  "mt-1.5 text-[36px] leading-none font-bold tracking-[-0.04em] tabular-nums",
                  s.success && s.value > 0 && "text-success",
                )}
              >
                {s.value}
              </motion.div>
              <div className="mt-2 h-4 text-[12.5px] text-ink-3 max-sm:hidden">{s.hint}</div>
            </Link>
            {i < steps.length - 1 && (
              <ChevronRight className="pointer-events-none absolute top-1/2 -right-2 size-4 -translate-y-1/2 text-ink-3/70 max-sm:hidden" />
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function SectionHead({ title, to, label = "See all" }) {
  return (
    <div className="flex items-baseline justify-between px-6 pt-5 pb-2">
      <h2 className="text-title-3">{title}</h2>
      {to && (
        <Link to={to} className="text-[14px] font-medium text-accent hover:underline">
          {label}
        </Link>
      )}
    </div>
  );
}

function LiveJobs({ jobs, loading }) {
  return (
    <Card className="overflow-hidden">
      <SectionHead title="Live jobs" to="/hr/jobs" />
      {loading ? (
        <div className="space-y-2 p-6 pt-3">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : jobs.length === 0 ? (
        <p className="px-6 pt-1 pb-6 text-[15px] text-ink-2">
          Nothing live.{" "}
          <Link to="/hr/jobs" className="font-medium text-accent hover:underline">
            Publish a draft
          </Link>
        </p>
      ) : (
        <ul className="px-3 pb-3">
          {jobs.map((job) => {
            const rounds = [...job.rounds].sort((a, b) => a.order - b.order);
            const current = rounds.find((r) => r.status === "open");
            return (
              <li key={job.id}>
                <Link
                  to={`/hr/jobs/${job.id}`}
                  className="group flex items-center gap-4 rounded-[16px] px-3 py-3 transition-colors hover:bg-fill/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[16px] font-semibold tracking-[-0.01em]">{job.title}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-2">
                      {current ? (
                        <>
                          <RoundIcon type={current.round_type} size={18} className="!rounded-md" />
                          <span className="truncate">{current.title}</span>
                        </>
                      ) : (
                        <span>{untilDeadline(job.deadline)}</span>
                      )}
                    </div>
                  </div>
                  <span className="hidden w-32 shrink-0 items-center gap-[3px] sm:flex" aria-hidden>
                    {rounds.map((r) => (
                      <span
                        key={r.id}
                        className={clsx(
                          "h-[5px] flex-1 rounded-full",
                          r.status === "completed" ? "bg-success" : r.status === "open" ? "bg-accent" : "bg-fill-2",
                        )}
                      />
                    ))}
                  </span>
                  <span className="w-10 shrink-0 text-right text-[17px] font-semibold tabular-nums">
                    {job.applicant_count}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Sessions({ sessions }) {
  return (
    <Card className="overflow-hidden">
      <SectionHead title="Coming up" to="/hr/sessions" />
      {sessions.length ? (
        <ul className="px-3 pb-3">
          {sessions.map((s) => {
            const at = new Date(s.scheduled_at);
            return (
              <li key={s.id}>
                <Link
                  to={`/hr/applications/${s.application_id}`}
                  className="flex items-center gap-3 rounded-[16px] px-3 py-2.5 transition-colors hover:bg-fill/60"
                >
                  <div className="grid w-11 shrink-0 overflow-hidden rounded-xl bg-surface text-center shadow-card dark:bg-elevated">
                    <span className="bg-danger py-px text-[10px] font-bold tracking-wide text-white uppercase">
                      {at.toLocaleDateString(undefined, { month: "short" })}
                    </span>
                    <span className="py-0.5 text-[18px] leading-6 font-semibold tabular-nums">{at.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{s.candidate}</div>
                    <div className="truncate text-[13px] text-ink-2">
                      {at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · {s.round}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-6 pt-1 pb-6 text-[15px] text-ink-2">Nothing scheduled.</p>
      )}
    </Card>
  );
}

function Recent({ applicants }) {
  return (
    <Card className="overflow-hidden">
      <SectionHead title="New applicants" to="/hr/candidates" />
      {applicants.length ? (
        <ul className="px-3 pb-3">
          {applicants.map((a) => (
            <li key={a.id}>
              <Link
                to={`/hr/applications/${a.id}`}
                className="flex items-center gap-3 rounded-[16px] px-3 py-2.5 transition-colors hover:bg-fill/60"
              >
                <Avatar name={a.candidate} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium">{a.candidate}</div>
                  <div className="truncate text-[13px] text-ink-2">
                    {a.job} · {ago(a.created_at)}
                  </div>
                </div>
                {a.status !== "in_progress" && a.status !== "applied" && <StatusBadge status={a.status} />}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-6 pt-1 pb-6 text-[15px] text-ink-2">No applicants yet.</p>
      )}
    </Card>
  );
}
