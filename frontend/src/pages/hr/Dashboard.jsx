import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Sparkles, UserPlus } from "lucide-react";
import { Link } from "react-router";

import { useTitle } from "@/components/domain";
import { ActivityFeed } from "@/components/hr/ActivityFeed";
import { Agenda } from "@/components/hr/Agenda";
import { JobBoardCard } from "@/components/hr/JobBoardCard";
import { Briefing, Numbers } from "@/components/hr/Briefing";
import { NeedsYou } from "@/components/hr/NeedsShelf";
import { SectionHeading, TextLink } from "@/components/layout/Masthead";
import { ButtonLink, Card, IconTile, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";

export default function HrDashboard() {
  useTitle("Dashboard");
  const user = useUser();
  const { data, isPending } = useQuery({
    queryKey: ["hr", "dashboard"],
    queryFn: () => api.get("/hr/dashboard/"),
    refetchInterval: 60_000,
  });
  const fresh = data && data.open_jobs + data.draft_jobs === 0;

  const ready = data && !fresh;

  return (
    <div className="space-y-16 pt-2 sm:space-y-20">
      <div className="space-y-10 sm:space-y-12">
        <Briefing name={user.first_name} data={ready ? data : null} />
        {ready && <Numbers data={data} />}
      </div>
      {isPending ? (
        <DashboardSkeleton />
      ) : fresh ? (
        <FirstJob />
      ) : (
        data && (
          <>
            <div id="needs" className="scroll-mt-24">
              <NeedsYou items={data.attention} />
            </div>
            <JobBoards jobs={data.jobs} />
            <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
              <Card>
                <CardHead title="Coming up" to="/hr/sessions" label="All sessions" />
                <Agenda items={data.schedule} />
              </Card>
              <Card>
                <CardHead title="Latest" to="/hr/candidates" label="All candidates" />
                <ActivityFeed events={data.activity} me={user.full_name} />
              </Card>
            </section>
          </>
        )
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ jobs */

function JobBoards({ jobs }) {
  return (
    <section>
      <SectionHeading lead="Your jobs." rest="Where everyone stands." action={<TextLink to="/hr/jobs">All jobs</TextLink>} />
      {jobs.length ? (
        <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-2">
          {jobs.map((job, i) => (
            <JobBoardCard key={job.id} job={job} index={i} />
          ))}
        </div>
      ) : (
        <Card className="mt-6 p-7 text-[15px] text-ink-2">
          Nothing is live right now.{" "}
          <Link to="/hr/jobs" className="font-medium text-accent hover:underline">
            Publish a draft
          </Link>
        </Card>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ the rest */

function CardHead({ title, to, label }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-6 pt-5 pb-3">
      <h2 className="text-title-3">{title}</h2>
      {to && (
        <Link to={to} className="text-[14px] font-medium whitespace-nowrap text-accent hover:underline">
          {label}
        </Link>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-16">
      <Skeleton className="h-[148px] !rounded-[28px]" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-[300px] !rounded-card" />
        <Skeleton className="h-[300px] !rounded-card" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-[330px] !rounded-card" />
        <Skeleton className="h-[330px] !rounded-card" />
      </div>
    </div>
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
        <IconTile
          icon={<Sparkles />}
          gradient="from-[#2997ff] to-[#5e5ce6]"
          size={64}
          className="relative mx-auto shadow-float"
        />
        <h2 className="relative mt-6 text-title-1">Post your first job</h2>
        <p className="relative mx-auto mt-3 max-w-md text-[17px] leading-[1.5] text-ink-2">
          Describe the role, plan its rounds and publish. SkillHire runs the rest.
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
