import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, Briefcase, CalendarClock, PlayCircle, Sparkles } from "lucide-react";
import { Link } from "react-router";

import { ACTIVE, isAssessment, StageStepper } from "@/components/candidate/shared";
import { JobCard, JobCardSkeleton, RoundIcon, StatusBadge, useTitle } from "@/components/domain";
import { ButtonLink, Card, EmptyState, OrgLogo, ProgressRing, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { dateTime, ROUND_TYPE } from "@/lib/format";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function nextSteps(details) {
  const steps = [];
  for (const application of details) {
    for (const round of application.rounds) {
      const openTest =
        isAssessment(round) &&
        round.round_status === "open" &&
        (round.status === "invited" || round.status === "in_progress");
      const session =
        !isAssessment(round) &&
        round.session?.status === "scheduled" &&
        new Date(round.session.scheduled_at).getTime() + round.session.duration_minutes * 60_000 > Date.now();
      if (openTest || session) steps.push({ application, round });
    }
  }
  return steps.sort((a, b) => sortTime(a.round) - sortTime(b.round));
}

function sortTime(round) {
  return new Date(round.session?.scheduled_at ?? round.closes_at ?? round.opens_at ?? Date.now()).getTime();
}

function NextStepCard({ step }) {
  const { application, round } = step;
  const test = isAssessment(round);
  const resume = round.attempt?.status === "in_progress";
  const href = test
    ? `/test/${application.id}/${round.id}`
    : round.session
      ? `/session/${round.session.id}`
      : `/applications/${application.id}`;
  const ready = test ? resume || !round.start_blocker : !!round.session?.can_join;
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
      <RoundIcon type={round.round_type} size={48} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] text-ink-2">
          {application.job.company.name} · {application.job.title}
        </div>
        <div className="text-headline mt-0.5">{round.title}</div>
        <div className="mt-1 text-[13px] text-ink-2">
          {test
            ? resume
              ? "In progress — pick up where you left off"
              : (round.start_blocker ?? `${round.duration_minutes} min · closes ${dateTime(round.closes_at)}`)
            : `${dateTime(round.session?.scheduled_at)} · ${round.session?.duration_minutes} min${round.session?.interviewer ? ` with ${round.session.interviewer}` : ""}`}
        </div>
      </div>
      {ready ? (
        <ButtonLink to={href} icon={test ? <PlayCircle className="size-4" /> : <CalendarClock className="size-4" />}>
          {test ? (resume ? "Resume" : "Start test") : "Join"}
        </ButtonLink>
      ) : (
        <ButtonLink to={`/applications/${application.id}`} variant="secondary">
          Details
        </ButtonLink>
      )}
    </Card>
  );
}

export default function CandidateHome() {
  const user = useUser();
  useTitle("Home");
  const completion = user.profile_completion ?? 0;

  const applications = useQuery({
    queryKey: ["candidate", "applications"],
    queryFn: () => api.get("/applications/?page_size=100"),
  });
  const active = (applications.data?.results ?? []).filter((a) => ACTIVE.includes(a.status));
  const inRounds = active.filter((a) => a.status === "in_progress").slice(0, 8);
  const details = useQueries({
    queries: inRounds.map((a) => ({
      queryKey: ["candidate", "application", a.id],
      queryFn: () => api.get(`/applications/${a.id}/`),
    })),
  });
  const steps = nextSteps(details.flatMap((d) => (d.data ? [d.data] : [])));
  const loadingSteps = applications.isPending || details.some((d) => d.isPending);

  const recommended = useQuery({
    queryKey: ["jobs", "recommended"],
    queryFn: () => api.get("/jobs/?page_size=6"),
  });

  return (
    <div className="space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[15px] text-ink-2">{greeting()},</p>
          <h1 className="text-title-1 mt-1">{user.first_name}.</h1>
          <p className="mt-2 text-[17px] text-ink-2">
            {steps.length
              ? `You have ${steps.length === 1 ? "one thing" : `${steps.length} things`} waiting for you.`
              : active.length
                ? "Your applications are moving. We'll let you know the moment anything changes."
                : "Let's find your next role."}
          </p>
        </div>
        {completion < 100 && (
          <Link
            to="/profile"
            className="card group flex items-center gap-4 p-4 pr-5 transition-shadow hover:shadow-float"
          >
            <ProgressRing value={completion}>{completion}%</ProgressRing>
            <div>
              <div className="text-headline">Complete your profile</div>
              <div className="text-[13px] text-ink-2">Recruiters see this first</div>
            </div>
            <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </header>

      <section>
        <h2 className="text-title-3 mb-4">Up next</h2>
        {loadingSteps ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-card" />
          </div>
        ) : steps.length ? (
          <div className="space-y-3">
            {steps.map((s) => (
              <NextStepCard key={`${s.application.id}-${s.round.id}`} step={s} />
            ))}
          </div>
        ) : (
          <Card className="flex items-center gap-4 p-5 text-[15px] text-ink-2">
            <span className="grid size-11 place-items-center rounded-xl bg-fill text-ink-3">
              <Sparkles className="size-5" />
            </span>
            Nothing to do right now. Tests and interviews will show up here when they open.
          </Card>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-title-3">Your applications</h2>
          {active.length > 0 && (
            <Link to="/applications" className="text-[15px] font-medium text-accent hover:underline">
              See all
            </Link>
          )}
        </div>
        {applications.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-32 rounded-card" />
            <Skeleton className="h-32 rounded-card" />
          </div>
        ) : active.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {active.slice(0, 4).map((a) => (
              <Link
                key={a.id}
                to={`/applications/${a.id}`}
                className="card block p-5 transition-shadow hover:shadow-float"
              >
                <div className="flex items-start gap-3">
                  <OrgLogo name={a.job.company.name} src={a.job.company.logo} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-headline">{a.job.title}</div>
                    <div className="truncate text-[13px] text-ink-2">
                      {a.job.company.name}
                      {a.current_round && ` · ${ROUND_TYPE[a.current_round.round_type]}`}
                    </div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <StageStepper status={a.status} className="mt-5" />
              </Link>
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={<Briefcase className="size-6" />}
              title="No active applications"
              body="When you apply, every round and result will be tracked right here."
              action={<ButtonLink to="/jobs">Browse jobs</ButtonLink>}
            />
          </Card>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-title-3">Open roles for you</h2>
          <Link to="/jobs" className="text-[15px] font-medium text-accent hover:underline">
            Browse all
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recommended.isPending
            ? Array.from({ length: 3 }, (_, i) => <JobCardSkeleton key={i} />)
            : recommended.data?.results.map((job) => <JobCard key={job.id} job={job} />)}
        </div>
        {recommended.data && recommended.data.results.length === 0 && (
          <Card>
            <EmptyState title="No open roles right now" body="New jobs are posted every day. Check back soon." />
          </Card>
        )}
      </section>
    </div>
  );
}
