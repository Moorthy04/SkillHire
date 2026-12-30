import { useQueries, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Briefcase, ChevronRight, PlayCircle, Sparkles, Video } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { ACTIVE, isAssessment, StageStepper } from "@/components/candidate/shared";
import { JobCard, JobCardSkeleton, ROUND_ICON, RoundIcon, StatusBadge, useTitle } from "@/components/domain";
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

/* Apple Store-style colour cards, one tint per kind of round. */
const TINT = {
  aptitude: "from-[#f1e9ff] to-[#e3dcff] text-[#3b1f66] dark:from-[#2b2140] dark:to-[#211b38] dark:text-[#eadcff]",
  mcq: "from-[#e4f0ff] to-[#d6e6ff] text-[#0b3a75] dark:from-[#16263d] dark:to-[#121e33] dark:text-[#d7e8ff]",
  coding: "from-[#e2f7e9] to-[#d2f0dd] text-[#0d4a25] dark:from-[#14301f] dark:to-[#10261a] dark:text-[#d2f5df]",
  live_practical: "from-[#fff0dc] to-[#ffe4c4] text-[#6b3500] dark:from-[#3a2914] dark:to-[#2e2010] dark:text-[#ffe6c7]",
  interview: "from-[#ffe6ee] to-[#ffd6e2] text-[#6e1233] dark:from-[#3a1824] dark:to-[#2e131d] dark:text-[#ffd9e5]",
};

const GLYPH = {
  aptitude: "from-[#c77dff] to-[#7b3fe4]",
  mcq: "from-[#5ac8fa] to-[#0a6cff]",
  coding: "from-[#4cd964] to-[#16a34a]",
  live_practical: "from-[#ffb340] to-[#ff7a00]",
  interview: "from-[#ff7aa2] to-[#e8335f]",
};

function stepLink(step) {
  const { application, round } = step;
  const test = isAssessment(round);
  const resume = round.attempt?.status === "in_progress";
  return {
    test,
    resume,
    href: test
      ? `/test/${application.id}/${round.id}`
      : round.session
        ? `/session/${round.session.id}`
        : `/applications/${application.id}`,
    ready: test ? resume || !round.start_blocker : !!round.session?.can_join,
  };
}

function when(round) {
  const test = isAssessment(round);
  if (test) {
    if (round.attempt?.status === "in_progress") return "In progress. Pick up where you left off.";
    return round.start_blocker ?? `${round.duration_minutes} minutes · closes ${dateTime(round.closes_at)}`;
  }
  return `${dateTime(round.session?.scheduled_at)} · ${round.session?.duration_minutes} min${
    round.session?.interviewer ? ` with ${round.session.interviewer}` : ""
  }`;
}

/** The one thing to do next, as a big colour card. */
function NextHero({ step }) {
  const { application, round } = step;
  const { test, resume, href, ready } = stepLink(step);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", bounce: 0, duration: 0.7 }}
      className={clsx(
        "relative isolate overflow-hidden rounded-sheet bg-gradient-to-br p-7 sm:p-10",
        TINT[round.round_type],
      )}
    >
      <span
        aria-hidden
        className={clsx(
          "pointer-events-none absolute top-1/2 right-[7%] grid size-40 -translate-y-1/2 rotate-[-8deg] place-items-center rounded-[44px] bg-gradient-to-br text-white max-md:hidden [&>svg]:size-[72px] [&>svg]:stroke-[1.75]",
          "shadow-[inset_0_1.5px_0_rgb(255_255_255/0.45),inset_0_-8px_18px_rgb(0_0_0/0.12),0_30px_60px_-20px_rgb(0_0_0/0.35)]",
          GLYPH[round.round_type],
        )}
      >
        <span className="absolute inset-x-5 top-2 h-12 rounded-[30px] bg-gradient-to-b from-white/45 to-transparent" />
        {ROUND_ICON[round.round_type]}
      </span>
      <div className="text-[13px] font-semibold tracking-[0.02em] opacity-70">
        Up next · Round {round.order}
      </div>
      <h2 className="mt-2 text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] font-bold tracking-[-0.035em]">{round.title}</h2>
      <p className="mt-2 text-[17px] font-medium opacity-80">
        {application.job.company.name} · {application.job.title}
      </p>
      <p className="mt-1 max-w-lg text-[15px] opacity-70">{when(round)}</p>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        {ready ? (
          <ButtonLink
            to={href}
            size="lg"
            icon={test ? <PlayCircle className="size-[18px]" /> : <Video className="size-[18px]" />}
          >
            {test ? (resume ? "Resume test" : "Start test") : "Join"}
          </ButtonLink>
        ) : null}
        <Link
          to={`/applications/${application.id}`}
          className="flex h-11 items-center gap-1 rounded-full px-4 text-[15px] font-medium opacity-80 transition-[opacity,background-color] hover:bg-white/40 hover:opacity-100 dark:hover:bg-white/10"
        >
          Details <ChevronRight className="size-4" />
        </Link>
      </div>
    </motion.div>
  );
}

function NextStepCard({ step }) {
  const { application, round } = step;
  const { test, resume, href, ready } = stepLink(step);
  return (
    <Card className="flex items-center gap-4 p-4 pr-5">
      <RoundIcon type={round.round_type} size={44} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-headline">{round.title}</div>
        <div className="truncate text-[13px] text-ink-2">
          {application.job.title} · {when(round)}
        </div>
      </div>
      {ready ? (
        <ButtonLink to={href} size="sm">
          {test ? (resume ? "Resume" : "Start") : "Join"}
        </ButtonLink>
      ) : (
        <ButtonLink to={`/applications/${application.id}`} size="sm" variant="secondary">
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
          <h1 className="text-title-1">
            {greeting()}, {user.first_name.split(" ")[0]}.
          </h1>
          <p className="mt-2 text-[17px] text-ink-2">
            {steps.length
              ? `${steps.length === 1 ? "One thing" : `${steps.length} things`} waiting for you.`
              : active.length
                ? "Your applications are moving. We'll tell you the moment anything changes."
                : "Let's find your next role."}
          </p>
        </div>
        {completion < 100 && (
          <Link to="/profile" className="card card-lift group flex items-center gap-4 p-3 pr-5">
            <ProgressRing value={completion} size={48}>
              <span className="text-[12px]">{completion}%</span>
            </ProgressRing>
            <div>
              <div className="text-headline">Finish your profile</div>
              <div className="text-[13px] text-ink-2">Recruiters see it first</div>
            </div>
            <ChevronRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </header>

      <section>
        {loadingSteps ? (
          <Skeleton className="h-[300px] !rounded-sheet" />
        ) : steps.length ? (
          <div className="space-y-3">
            <NextHero step={steps[0]} />
            {steps.slice(1).map((s) => (
              <NextStepCard key={`${s.application.id}-${s.round.id}`} step={s} />
            ))}
          </div>
        ) : (
          <Card className="flex items-center gap-4 p-5 text-[15px] text-ink-2">
            <span className="grid size-11 place-items-center rounded-xl bg-fill text-ink-3">
              <Sparkles className="size-5" />
            </span>
            Nothing to do right now. Tests and interviews show up here when they open.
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
                className="card card-lift block p-5"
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
