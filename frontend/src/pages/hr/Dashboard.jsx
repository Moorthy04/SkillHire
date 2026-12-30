import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  FileSignature,
  Layers,
  PartyPopper,
  Scale,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { useTitle } from "@/components/domain";
import { ActivityFeed } from "@/components/hr/ActivityFeed";
import { Agenda } from "@/components/hr/Agenda";
import { BarChart } from "@/components/hr/BarChart";
import { JobBoardCard } from "@/components/hr/JobBoardCard";
import { NeedsYou } from "@/components/hr/NeedsShelf";
import { Masthead, SectionHeading, TextLink } from "@/components/layout/Masthead";
import { ButtonLink, Card, IconTile, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { spell } from "@/lib/format";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.6, delay });

/* Things that are moving on their own: shown on the shelf, but they don't count as waiting on you. */
const QUIET = new Set(["test_running", "draft"]);

export default function HrDashboard() {
  useTitle("Dashboard");
  const user = useUser();
  const { data, isPending } = useQuery({
    queryKey: ["hr", "dashboard"],
    queryFn: () => api.get("/hr/dashboard/"),
    refetchInterval: 60_000,
  });
  const fresh = data && data.open_jobs + data.draft_jobs === 0;

  return (
    <div className="space-y-16 pt-2 sm:space-y-20">
      <div className="space-y-10 sm:space-y-12">
        <Masthead
          name={user.first_name}
          {...(data && !fresh ? summary(data) : {})}
          links={[
            { to: "/hr/jobs/new", label: "New job" },
            { to: "/hr/team", label: "Invite your team" },
          ]}
        />
        {data && !fresh && <Glance data={data} />}
      </div>
      {isPending ? (
        <DashboardSkeleton />
      ) : fresh ? (
        <FirstJob />
      ) : (
        data && (
          <>
            <NeedsYou items={data.attention} />
            <JobBoards jobs={data.jobs} />
            <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
              <div className="space-y-5">
                <Card>
                  <CardHead title="Coming up" to="/hr/sessions" label="All sessions" />
                  <Agenda items={data.schedule} />
                </Card>
                <Card className="pb-6">
                  <CardHead
                    title="Applications"
                    aside={`${data.series.reduce((sum, d) => sum + d.count, 0)} in the last two weeks`}
                  />
                  <div className="px-6 pt-3">
                    <BarChart data={data.series} height={168} />
                  </div>
                </Card>
              </div>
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

/* ------------------------------------------------------------------ masthead */

/** "Four things need you. Three interviews booked." */
function summary(data) {
  const waiting = data.attention.filter((a) => !QUIET.has(a.kind)).length;
  const sessions = data.schedule.filter((s) => s.kind === "session");
  const word = sessions.every((s) => s.round.round_type === "interview") ? "interview" : "session";
  return {
    lead: waiting ? `${spell(waiting)} ${waiting === 1 ? "thing needs" : "things need"} you.` : "Nothing needs you.",
    rest: sessions.length
      ? `${spell(sessions.length)} ${sessions.length === 1 ? word : `${word}s`} booked.`
      : data.attention.some((a) => a.kind === "test_running")
        ? "A test is running."
        : "No sessions booked.",
  };
}

/* ------------------------------------------------------------------ at a glance */

const GLANCE = [
  {
    key: "applicants",
    label: "Applicants",
    to: "/hr/candidates",
    icon: <Users />,
    gradient: "from-[#5ac8fa] to-[#0a6cff]",
  },
  {
    key: "in_rounds",
    label: "In rounds",
    to: "/hr/candidates?status=in_progress",
    icon: <Layers />,
    gradient: "from-[#7d7aff] to-[#4b44d6]",
  },
  {
    key: "final_review",
    label: "Final review",
    to: "/hr/candidates?status=final_review",
    icon: <Scale />,
    gradient: "from-[#da8fff] to-[#8944ab]",
  },
  { key: "offers_sent", label: "Offers", to: "/hr/offers", icon: <FileSignature />, gradient: "from-[#ffb340] to-[#ff7a00]" },
  { key: "hired", label: "Hired", to: "/hr/offers", icon: <PartyPopper />, gradient: "from-[#5de38a] to-[#1fae5b]" },
];

/** The whole company's hiring as the Apple Store's category row: an icon, a number, a name. */
function Glance({ data }) {
  return (
    <nav
      aria-label="Hiring at a glance"
      className="-mx-4 flex snap-x gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-2 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {GLANCE.map((g, i) => (
        <Link
          key={g.key}
          to={g.to}
          className="group flex w-[104px] shrink-0 snap-start flex-col items-center rounded-[22px] px-2 pt-4 pb-3.5 text-center transition-colors hover:bg-surface sm:w-auto dark:hover:bg-surface/70"
        >
          <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring(i * 0.04)}>
            <IconTile
              icon={g.icon}
              gradient={g.gradient}
              size={56}
              className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-translate-y-0.5"
            />
          </motion.span>
          <span className="mt-3.5 text-[30px] leading-none font-bold tracking-[-0.035em] tabular-nums">
            {data[g.key]}
          </span>
          <span className="mt-1.5 text-[14px] font-medium whitespace-nowrap text-ink-2">{g.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ needs you */

/* ------------------------------------------------------------------ jobs */

function JobBoards({ jobs }) {
  return (
    <section>
      <SectionHeading lead="Your jobs." rest="Where everyone stands." action={<TextLink to="/hr/jobs">All jobs</TextLink>} />
      {jobs.length ? (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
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

function CardHead({ title, to, label, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-6 pt-5 pb-3">
      <h2 className="text-title-3">{title}</h2>
      {to && (
        <Link to={to} className="text-[14px] font-medium whitespace-nowrap text-accent hover:underline">
          {label}
        </Link>
      )}
      {aside && <span className="text-[13px] whitespace-nowrap text-ink-2">{aside}</span>}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-16">
      <div className="flex gap-5 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[372px] w-[296px] shrink-0 !rounded-[28px]" />
        ))}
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
