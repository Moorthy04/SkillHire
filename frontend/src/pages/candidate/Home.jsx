import { useQueries, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Briefcase, CalendarPlus, ChevronRight, PartyPopper, PlayCircle, Search, Video } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { ACTIVE, isAssessment } from "@/components/candidate/shared";
import { ApplicationCardOutline, JobCardOutline } from "@/components/candidate/outlines";
import { Tracker, trackSteps } from "@/components/candidate/Tracker";
import {
  JobCard,
  ROUND_GLYPH,
  ROUND_ICON,
  RoundIcon,
  StatusBadge,
  jobPlace,
  useTitle,
} from "@/components/domain";
import { Masthead, SectionHeading, TextLink } from "@/components/layout/Masthead";
import { Button, ButtonLink, Card, Handnote, IconTile, OrgLogo, Shelf, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { downloadEvent, sessionEvent } from "@/lib/calendar";
import { date, dateTime, midSentence, money, shortDateTime, spell } from "@/lib/format";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.7, delay });

/** Open tests and booked sessions across every application, soonest first. */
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
  return new Date(
    round.session?.scheduled_at ?? round.entry_closes_at ?? round.closes_at ?? round.opens_at ?? Date.now(),
  ).getTime();
}

function stepLink({ application, round }) {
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
  if (isAssessment(round)) {
    if (round.attempt?.status === "in_progress") return "In progress. Pick up where you left off.";
    if (round.start_blocker) return round.start_blocker;
    if (round.entry_closes_at) return `${round.duration_minutes} minutes · join by ${midSentence(dateTime(round.entry_closes_at))}`;
    return `${round.duration_minutes} minutes · open until ${midSentence(dateTime(round.closes_at))}`;
  }
  const s = round.session;
  return `${dateTime(s?.scheduled_at)} · ${s?.duration_minutes} min${s?.interviewer ? ` with ${s.interviewer}` : ""}`;
}

/** "Interview tomorrow at 11:00 AM." for the masthead. */
function headline(step) {
  const { round } = step;
  if (isAssessment(round)) {
    if (round.attempt?.status === "in_progress") return `Finish your ${round.title}.`;
    if (round.entry_closes_at) return `${round.title}: join by ${midSentence(shortDateTime(round.entry_closes_at))}.`;
    return `${round.title} open until ${midSentence(shortDateTime(round.closes_at))}.`;
  }
  const at = round.session.scheduled_at;
  return `${round.title} ${midSentence(dateTime(at)).replace(", ", " at ")}.`;
}

export default function CandidateHome() {
  const user = useUser();
  useTitle("Home");
  const completion = user.profile_completion ?? 0;

  const applications = useQuery({
    queryKey: ["candidate", "applications"],
    queryFn: () => api.get("/applications/?page_size=100"),
  });
  const all = applications.data?.results ?? [];
  const active = all.filter((a) => ACTIVE.includes(a.status));
  const details = useQueries({
    queries: active.slice(0, 6).map((a) => ({
      queryKey: ["candidate", "application", a.id],
      queryFn: () => api.get(`/applications/${a.id}/`),
    })),
  });
  const loaded = details.flatMap((d) => (d.data ? [d.data] : []));
  const loading = applications.isPending || details.some((d) => d.isPending);
  const steps = nextSteps(loaded);
  const offers = loaded.filter((a) => a.status === "offered" && a.offer?.status === "sent");

  const jobs = useQuery({ queryKey: ["jobs", "recommended"], queryFn: () => api.get("/jobs/?page_size=12") });
  const openRoles = (jobs.data?.results ?? []).filter((j) => !j.has_applied).slice(0, 8);

  const todo = offers.length + steps.length;
  const summary = loading
    ? {}
    : {
        lead: todo ? `${spell(todo)} ${todo === 1 ? "thing" : "things"} to do.` : "Nothing to do right now.",
        rest: offers.length
          ? `${offers.length === 1 ? "An offer is" : "Offers are"} waiting.`
          : steps.length
            ? headline(steps[0])
            : active.length
              ? "We'll tell you the moment anything changes."
              : "Let's find your next role.",
      };

  return (
    <div className="space-y-16 pt-2 sm:space-y-20">
      <Masthead
        name={user.first_name}
        {...summary}
        loading={loading}
        links={[
          { to: "/jobs", label: "Find jobs" },
          { to: "/profile", label: completion < 100 ? `Finish your profile · ${completion}%` : "Your profile" },
        ]}
      />

      {loading ? (
        <HeroOutline />
      ) : (
        todo > 0 && (
          <section className="space-y-3" aria-label="Up next">
            {offers.map((a) => (
              <OfferHero key={a.id} application={a} />
            ))}
            {steps.map((s, i) =>
              i === 0 && !offers.length ? (
                <NextHero key={`${s.application.id}-${s.round.id}`} step={s} />
              ) : (
                <NextStepCard key={`${s.application.id}-${s.round.id}`} step={s} />
              ),
            )}
          </section>
        )
      )}

      <section>
        <SectionHeading
          lead="Your applications."
          rest="Every step, as it happens."
          action={all.length > 0 && <TextLink to="/applications">All applications</TextLink>}
        />
        <div className="mt-6 space-y-4">
          {loading ? (
            <div role="status" aria-label="Loading" className="space-y-4">
              <ApplicationCardOutline index={0} />
              <ApplicationCardOutline index={1} />
            </div>
          ) : loaded.length ? (
            loaded.map((a, i) => <ApplicationCard key={a.id} application={a} index={i} />)
          ) : (
            <NoApplications past={all.length} />
          )}
        </div>
      </section>

      {(jobs.isPending || openRoles.length > 0) && (
        <Shelf
          label="Open roles"
          heading={
            <>
              <span>Open roles.</span> <span className="tone-2">Still taking applications.</span>
            </>
          }
          action={<TextLink to="/jobs">Browse all</TextLink>}
        >
          {jobs.isPending
            ? [0, 1, 2, 3].map((i) => (
                <div key={i} role="status" aria-label="Loading" className="flex w-[300px] shrink-0 sm:w-[340px]">
                  <JobCardOutline index={i} className="w-full" />
                </div>
              ))
            : openRoles.map((job) => (
                <div key={job.id} className="flex w-[300px] shrink-0 snap-start sm:w-[340px]">
                  <JobCard job={job} className="w-full" />
                </div>
              ))}
        </Shelf>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ up next */

/* Apple Store-style colour cards: each round format keeps the colour of its icon. */
const TINT = {
  test: "from-[#e6f1ff] to-[#d5e6ff] text-[#0b3a75] dark:from-[#16263d] dark:to-[#111d31] dark:text-[#d7e8ff]",
  interview: "from-[#f2eaff] to-[#e4dbff] text-[#3b1f66] dark:from-[#2b2140] dark:to-[#211a37] dark:text-[#eadcff]",
  live_practical:
    "from-[#fff1de] to-[#ffe3c2] text-[#6b3500] dark:from-[#3a2914] dark:to-[#2d1f0f] dark:text-[#ffe6c7]",
};

/** A big glossy icon floating at the right of a hero card. */
function HeroGlyph({ gradient, children }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "pointer-events-none absolute top-1/2 right-[7%] grid size-40 -translate-y-1/2 rotate-[-8deg] place-items-center rounded-[44px] bg-gradient-to-br text-white max-md:hidden [&>svg]:size-[72px] [&>svg]:stroke-[1.75]",
        "shadow-[inset_0_1.5px_0_rgb(255_255_255/0.45),inset_0_-8px_18px_rgb(0_0_0/0.12),0_30px_60px_-20px_rgb(0_0_0/0.35)]",
        gradient,
      )}
    >
      <span className="absolute inset-x-5 top-2 h-12 rounded-[30px] bg-gradient-to-b from-white/45 to-transparent" />
      {children}
    </span>
  );
}

const DETAILS =
  "flex h-11 items-center gap-1 rounded-full px-4 text-[15px] font-medium opacity-80 transition-[opacity,background-color] hover:bg-white/40 hover:opacity-100 dark:hover:bg-white/10";

/** The up-next hero on its way: eyebrow, the big title, two lines under it, the buttons and the glossy glyph. */
function HeroOutline() {
  return (
    <div role="status" aria-label="Loading" className="card relative isolate overflow-hidden !rounded-sheet p-7 sm:p-10">
      <Skeleton className="absolute top-1/2 right-[7%] size-40 -translate-y-1/2 rotate-[-8deg] !rounded-[44px] max-md:hidden" />
      <div className="flex h-[18px] items-center">
        <Skeleton className="h-3 w-36 !rounded-full" />
      </div>
      <div className="mt-2 flex h-[1.05em] items-center text-[clamp(2rem,4.5vw,3rem)]">
        <Skeleton className="h-[0.78em] w-[min(26rem,80%)] !rounded-full" />
      </div>
      <div className="mt-2 flex h-[25px] items-center">
        <Skeleton className="h-4 w-[min(18rem,75%)] !rounded-full" />
      </div>
      <div className="mt-1 flex h-[22px] items-center">
        <Skeleton className="h-3.5 w-[min(14rem,60%)] !rounded-full" />
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Skeleton className="h-12 w-36 !rounded-full" />
        <Skeleton className="h-11 w-24 !rounded-full" />
      </div>
    </div>
  );
}

/** The one thing to do next, as a big colour card. */
function NextHero({ step }) {
  const { application, round } = step;
  const { test, resume, href, ready } = stepLink(step);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring()}
      className={clsx(
        "relative isolate overflow-hidden rounded-sheet bg-gradient-to-br p-7 sm:p-10",
        TINT[round.round_type] ?? TINT.test,
      )}
    >
      <HeroGlyph gradient={ROUND_GLYPH[round.round_type]}>{ROUND_ICON[round.round_type]}</HeroGlyph>
      <div className="text-[13px] font-semibold tracking-[0.02em] opacity-70">Up next · Round {round.order}</div>
      <h2 className="mt-2 max-w-[640px] text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] font-bold tracking-[-0.035em] text-balance">
        {round.title}
      </h2>
      <p className="mt-2 text-[17px] font-medium opacity-80">
        {application.job.company.name} · {application.job.title}
      </p>
      <p className="mt-1 max-w-lg text-[15px] opacity-70">{when(round)}</p>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        {ready ? (
          <>
            <ButtonLink
              to={href}
              size="lg"
              icon={test ? <PlayCircle className="size-[18px]" /> : <Video className="size-[18px]" />}
            >
              {test ? (resume ? "Resume test" : "Start test") : "Join"}
            </ButtonLink>
            <Handnote size="sm" arrow="left" tilt={-4} className="max-sm:hidden" delay={0.6}>
              you've got this
            </Handnote>
          </>
        ) : (
          round.session && (
            <Button
              size="lg"
              icon={<CalendarPlus className="size-[18px]" />}
              onClick={() => downloadEvent(sessionEvent(application, round))}
            >
              Add to calendar
            </Button>
          )
        )}
        <Link to={`/applications/${application.id}`} className={DETAILS}>
          Details <ChevronRight className="size-4" />
        </Link>
      </div>
    </motion.div>
  );
}

function OfferHero({ application }) {
  const { offer } = application;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring()}
      className="relative isolate overflow-hidden rounded-sheet bg-gradient-to-br from-[#e7f8ec] to-[#d3f1de] p-7 text-[#0d4a25] sm:p-10 dark:from-[#14301f] dark:to-[#10261a] dark:text-[#d2f5df]"
    >
      <HeroGlyph gradient="from-[#5de38a] to-[#1fae5b]">
        <PartyPopper />
      </HeroGlyph>
      <div className="text-[13px] font-semibold tracking-[0.02em] opacity-70">Offer · {offer.company_name}</div>
      <h2 className="mt-2 text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] font-bold tracking-[-0.035em] text-balance">
        You've got an offer.
      </h2>
      <p className="mt-2 text-[17px] font-medium opacity-80">
        {offer.job_title} · {money(offer.ctc, offer.currency, true)} a year
      </p>
      <p className="mt-1 text-[15px] opacity-70">
        Reply by {date(offer.respond_by, "EEEE d MMMM")}. You'd join on {date(offer.joining_date, "d MMMM")}.
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <ButtonLink to={`/offers/${offer.id}`} size="lg">
          View offer
        </ButtonLink>
        <Link to={`/applications/${application.id}`} className={DETAILS}>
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

/* ------------------------------------------------------------------ applications */

function ApplicationCard({ application, index }) {
  const { job } = application;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring(0.04 * index)}>
      <Link to={`/applications/${application.id}`} className="card card-lift block p-6 sm:p-7">
        <div className="flex items-start gap-4">
          <OrgLogo name={job.company.name} src={job.company.logo} size={48} />
          <div className="min-w-0 flex-1">
            <h3 className="text-[19px] leading-[1.25] font-semibold tracking-[-0.018em] text-balance">{job.title}</h3>
            <p className="mt-0.5 text-[14px] text-ink-2">
              {job.company.name} · {jobPlace(job)}
            </p>
          </div>
          <StatusBadge status={application.status} className="max-sm:hidden" />
        </div>
        <Tracker steps={trackSteps(application)} className="mt-7" />
      </Link>
    </motion.div>
  );
}

function NoApplications({ past }) {
  return (
    <Card className="flex flex-wrap items-center gap-5 p-7">
      <IconTile icon={<Briefcase />} gradient="from-[#5ac8fa] to-[#0a6cff]" size={48} />
      <div className="min-w-0 flex-1">
        <p className="text-title-3">{past ? "Nothing in progress." : "No applications yet."}</p>
        <p className="mt-0.5 text-[15px] text-ink-2">
          {past
            ? "Your past applications are under All applications."
            : "Apply to a role and every round will be tracked right here."}
        </p>
      </div>
      <ButtonLink to="/jobs" icon={<Search className="size-4" />}>
        Find jobs
      </ButtonLink>
    </Card>
  );
}
