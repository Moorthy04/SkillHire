import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Sparkles, UserPlus } from "lucide-react";
import { Link } from "react-router";

import { useTitle } from "@/components/domain";
import { ActivityFeed, ActivityFeedSkeleton } from "@/components/hr/ActivityFeed";
import { Agenda, AgendaSkeleton } from "@/components/hr/Agenda";
import { JobBoardCard } from "@/components/hr/JobBoardCard";
import { Briefing, Numbers, NumbersSkeleton } from "@/components/hr/Briefing";
import { NeedsYou } from "@/components/hr/NeedsShelf";
import { SectionHeading, TextLink } from "@/components/layout/Masthead";
import { ButtonLink, Card, IconTile, Scribble, Skeleton, SkeletonCircle, SkeletonRow } from "@/components/ui";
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
        <Briefing name={user.first_name} data={ready ? data : null} loading={isPending} />
        {ready ? <Numbers data={data} /> : isPending && <NumbersSkeleton />}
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

/** The dashboard below the greeting, in outline: the shelf of things waiting, the job cards and the two lists. */
function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-16 sm:space-y-20">
      <section>
        <h2 className="text-section">Needs you.</h2>
        <div className="mt-6 flex gap-5 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card flex h-[372px] w-[296px] shrink-0 flex-col !rounded-[28px] p-7 sm:w-[316px]">
              <Skeleton className="size-12 !rounded-[14px]" />
              <Skeleton className="mt-6 h-3 w-24 !rounded-full" />
              <Skeleton className="mt-3 h-6 w-[85%] !rounded-lg" />
              <Skeleton className="mt-2 h-6 w-1/2 !rounded-lg" />
              <Skeleton className="mt-3 h-3.5 w-2/3 !rounded-full" />
              <div className="mt-auto flex items-end justify-between">
                <div className="space-y-2.5">
                  <SkeletonRow avatar={24} wide="w-24" narrow="hidden" />
                  <SkeletonRow avatar={24} wide="w-28" narrow="hidden" />
                </div>
                <SkeletonCircle size={36} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section>
        <SectionHeading lead="Your jobs." rest="Where everyone stands." action={<TextLink to="/hr/jobs">All jobs</TextLink>} />
        <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="card p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2.5">
                  <Skeleton className="h-6 w-3/5 !rounded-lg" />
                  <Skeleton className="h-3.5 w-2/5 !rounded-full" />
                </div>
                <Skeleton className="h-9 w-10 !rounded-lg" />
              </div>
              <Skeleton className="mt-6 h-3 w-full !rounded-full" />
              <div className="mt-3 flex gap-5">
                <Skeleton className="h-3 w-24 !rounded-full" />
                <Skeleton className="h-3 w-20 !rounded-full" />
              </div>
              <div className="mt-6 flex items-center gap-3.5 border-t border-hairline pt-5">
                <SkeletonCircle size={44} />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-2.5 w-10 !rounded-full" />
                  <Skeleton className="h-3.5 w-36 !rounded-full" />
                </div>
                <div className="flex -space-x-1.5">
                  <SkeletonCircle size={26} />
                  <SkeletonCircle size={26} />
                  <SkeletonCircle size={26} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardHead title="Coming up" to="/hr/sessions" label="All sessions" />
          <AgendaSkeleton />
        </Card>
        <Card>
          <CardHead title="Latest" to="/hr/candidates" label="All candidates" />
          <ActivityFeedSkeleton />
        </Card>
      </section>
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
        <h2 className="relative mt-6 text-title-1">
          Post your <Scribble>first job</Scribble>
        </h2>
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
