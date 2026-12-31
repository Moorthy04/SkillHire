import clsx from "clsx";
import { format } from "date-fns";
import { CalendarDays, ChevronRight, FileSignature, Layers, PartyPopper, Plus, Scale, Timer, UserPlus, Users } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { Avatar, ButtonLink, IconTile } from "@/components/ui";
import { dayName, timeOfDay } from "@/lib/format";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.6, delay });

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const STATS = [
  { key: "applicants", label: "Applicants", to: "/hr/candidates", icon: <Users />, gradient: "from-[#5ac8fa] to-[#0a6cff]" },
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

/**
 * The top of the recruiter's day as one pane of glass, like a Today widget: the greeting and what needs them,
 * the next thing on the calendar beside it, and the whole company's numbers along the bottom.
 */
export function TodayHero({ name, lead, rest, data }) {
  const next = data?.schedule?.[0];
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring()}
      className="card relative overflow-hidden !rounded-[32px]"
    >
      {/* Light falling across the glass. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -right-24 size-[560px] rounded-full bg-[radial-gradient(closest-side,var(--ambient-1),transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 -left-24 size-[480px] rounded-full bg-[radial-gradient(closest-side,var(--ambient-2),transparent)]"
      />

      <div className="relative grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col">
          <p className="text-[13px] font-semibold tracking-[0.08em] text-ink-3 uppercase">
            {format(new Date(), "EEEE d MMMM")}
          </p>
          <h1 className="mt-2 text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[1.04] font-bold tracking-[-0.04em] text-balance">
            {greeting()}, {name.split(" ")[0]}.
          </h1>
          {lead && (
            <p className="mt-4 max-w-[34ch] text-[19px] leading-[1.35] font-semibold tracking-[-0.02em] text-balance sm:text-[21px]">
              {lead} {rest && <span className="text-ink-3">{rest}</span>}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-2.5 lg:mt-auto lg:pt-8">
            <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
              New job
            </ButtonLink>
            <ButtonLink to="/hr/team" variant="outline" icon={<UserPlus className="size-4" />}>
              Invite your team
            </ButtonLink>
          </div>
        </div>
        {data && <NextUp item={next} />}
      </div>

      {data && <Stats data={data} />}
    </motion.section>
  );
}

/** The soonest thing on the calendar: a live session, or a test window closing. */
function NextUp({ item }) {
  const tile = "flex flex-col rounded-[24px] bg-surface/75 p-5 ring-1 ring-hairline dark:bg-white/[0.04]";
  if (!item) {
    return (
      <div className={clsx(tile, "items-start justify-center")}>
        <IconTile icon={<CalendarDays />} gradient="from-[#ff6b6b] to-[#e5372c]" size={44} />
        <p className="mt-4 text-[17px] font-semibold tracking-[-0.015em]">Nothing booked</p>
        <p className="mt-1 text-[14px] text-ink-2">Interviews you schedule show up here.</p>
        <Link to="/hr/sessions" className="mt-4 inline-flex items-center gap-0.5 text-[14px] font-medium text-accent hover:underline">
          Live sessions
          <ChevronRight className="size-4" />
        </Link>
      </div>
    );
  }
  const session = item.kind === "session";
  const to = session ? `/hr/applications/${item.application_id}` : `/hr/rounds/${item.round.id}/results`;
  return (
    <Link to={to} className={clsx(tile, "group transition-shadow hover:shadow-[var(--shadow-lift)] focus-ring")}>
      <div className="flex items-center justify-between text-[13px] font-semibold">
        <span className="tracking-[0.06em] text-ink-3 uppercase">Next up</span>
        <span className="text-accent">{dayName(item.at)}</span>
      </div>
      <p className="mt-2 text-[40px] leading-none font-bold tracking-[-0.04em] tabular-nums">{timeOfDay(item.at)}</p>
      <p className="mt-3 truncate text-[16px] font-semibold tracking-[-0.012em]">
        {session ? item.round.title : `${item.round.title} closes`}
      </p>
      <div className="mt-auto flex items-center gap-2.5 pt-4">
        {session ? (
          <>
            <Avatar name={item.person.name} src={item.person.avatar} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium">{item.person.name}</span>
              <span className="block truncate text-[13px] text-ink-2">
                {item.interviewer ? `With ${item.interviewer}` : "No interviewer yet"}
              </span>
            </span>
          </>
        ) : (
          <>
            <IconTile icon={<Timer />} gradient="from-[#64d2ff] to-[#30b0c7]" size={32} />
            <span className="min-w-0 flex-1 truncate text-[14px] text-ink-2">{item.job.title}</span>
          </>
        )}
        <ChevronRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

/** The company's numbers along the foot of the card, each one a way into the list behind it. */
function Stats({ data }) {
  return (
    <nav
      aria-label="Hiring at a glance"
      className="relative flex snap-x overflow-x-auto border-t border-hairline [scrollbar-width:none] sm:grid sm:grid-cols-5 [&::-webkit-scrollbar]:hidden"
    >
      {STATS.map((s, i) => (
        <Link
          key={s.key}
          to={s.to}
          className={clsx(
            "group flex min-w-[148px] shrink-0 snap-start flex-col gap-3 px-6 py-5 transition-colors hover:bg-fill/50 focus-ring sm:min-w-0 sm:px-7",
            i > 0 && "border-l border-hairline",
          )}
        >
          <span className="flex items-center gap-2.5">
            <IconTile
              icon={s.icon}
              gradient={s.gradient}
              size={30}
              className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-110"
            />
            <span className="truncate text-[14px] font-medium text-ink-2">{s.label}</span>
          </span>
          <span className="text-[32px] leading-none font-bold tracking-[-0.04em] tabular-nums">{data[s.key]}</span>
        </Link>
      ))}
    </nav>
  );
}
