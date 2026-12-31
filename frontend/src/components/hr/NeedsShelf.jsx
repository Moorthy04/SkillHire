import clsx from "clsx";
import { ArrowRight, CalendarPlus, Check, ClipboardCheck, FileSignature, PenLine, Play, Scale, Timer } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { Avatar, AvatarStack, Card, IconTile, Scribble, Shelf } from "@/components/ui";
import { date, midSentence, plural, shortDateTime } from "@/lib/format";

const spring = (delay = 0) => ({ type: "spring", bounce: 0, duration: 0.6, delay });

/*
 * Each kind of to-do gets its own pastel, like the cards on the Apple Store's shelves. `--tint` is reused for
 * the avatar rings, so faces look cut out of the card.
 */
const NEED = {
  results: {
    eyebrow: "Results are in",
    icon: <ClipboardCheck />,
    gradient: "from-[#ffd60a] to-[#ff9f0a]",
    tint: "[--tint:#fbf2d5] dark:[--tint:#2c2510]",
    ink: "text-[#946200] dark:text-[#ffd60a]",
    copy: (a) => ({
      title: `Review the ${a.round.title}`,
      body: a.job.title,
      to: `/hr/rounds/${a.round.id}/results`,
    }),
  },
  decide: {
    eyebrow: "Final decision",
    icon: <Scale />,
    gradient: "from-[#da8fff] to-[#8944ab]",
    tint: "[--tint:#f1e9fb] dark:[--tint:#281d38]",
    ink: "text-[#8944ab] dark:text-[#da8fff]",
    copy: (a) => ({
      title: `Decide on ${plural(a.count, "finalist")}`,
      body: a.job.title,
      to: `/hr/candidates?job=${a.job.id}&status=final_review`,
    }),
  },
  schedule: {
    eyebrow: "To schedule",
    icon: <CalendarPlus />,
    gradient: "from-[#5ac8fa] to-[#0a6cff]",
    tint: "[--tint:#e5effc] dark:[--tint:#13243a]",
    ink: "text-[#0a6cff] dark:text-[#64b5ff]",
    copy: (a) => ({
      title: `Book ${plural(a.count, a.round.round_type === "live_practical" ? "session" : "interview")}`,
      body: `${a.round.title} · ${a.job.title}`,
      to: `/hr/rounds/${a.round.id}/results`,
    }),
  },
  start: {
    eyebrow: "Ready to start",
    icon: <Play />,
    gradient: "from-[#5de38a] to-[#1fae5b]",
    tint: "[--tint:#e3f4e9] dark:[--tint:#12291b]",
    ink: "text-[#1a7f43] dark:text-[#5de38a]",
    copy: (a) => ({
      title: `Start the ${a.round.title}`,
      body: `${a.job.title} · ${plural(a.count, "applicant")} waiting`,
      to: `/hr/jobs/${a.job.id}`,
    }),
  },
  offers: {
    eyebrow: "Offers out",
    icon: <FileSignature />,
    gradient: "from-[#ffb340] to-[#ff7a00]",
    tint: "[--tint:#fcecde] dark:[--tint:#32200f]",
    ink: "text-[#b25000] dark:text-[#ffb340]",
    copy: (a) => ({
      title: a.count === 1 ? "An offer awaits a reply" : `${a.count} offers await a reply`,
      body: `First reply due ${date(a.respond_by, "EEEE d MMMM")}`,
      to: "/hr/offers",
    }),
  },
  test_running: {
    eyebrow: "Live now",
    icon: <Timer />,
    gradient: "from-[#64d2ff] to-[#30b0c7]",
    tint: "[--tint:#e0f2f6] dark:[--tint:#0f2a31]",
    ink: "text-[#0e7490] dark:text-[#64d2ff]",
    copy: (a) => ({
      title: `${a.round.title} in progress`,
      body: `${a.job.title} · closes ${midSentence(shortDateTime(a.closes_at))}`,
      to: `/hr/rounds/${a.round.id}/results`,
    }),
  },
  draft: {
    eyebrow: "Draft",
    icon: <PenLine />,
    gradient: "from-[#aeaeb2] to-[#636366]",
    tint: "[--tint:#ececef] dark:[--tint:#222224]",
    ink: "text-ink-2",
    copy: (a) => ({
      title: a.job.title,
      body: a.rounds ? `${plural(a.rounds, "round")} planned. Publish when you're ready.` : "Add its rounds, then publish.",
      to: `/hr/jobs/${a.job.id}/edit`,
    }),
  },
};

export function NeedsYou({ items }) {
  const heading = (
    <>
      <span>Needs you.</span> <span className="tone-2">
        {items.length ? (
          "Only you can move these on."
        ) : (
          <>
            All <Scribble>caught up</Scribble>.
          </>
        )}
      </span>
    </>
  );
  if (!items.length) {
    return (
      <section>
        <h2 className="text-section text-balance">{heading}</h2>
        <Card className="mt-6 flex items-center gap-5 p-7">
          <IconTile icon={<Check />} gradient="from-[#5de38a] to-[#1fae5b]" size={48} />
          <div className="min-w-0">
            <p className="text-title-3">Nothing is waiting on you.</p>
            <p className="mt-0.5 text-[15px] text-ink-2">Results, decisions and interviews to book will show up here.</p>
          </div>
        </Card>
      </section>
    );
  }
  return (
    <Shelf heading={heading} label="Needs you">
      {items.map((item, i) => (
        <NeedCard key={`${item.kind}-${item.job?.id ?? ""}-${item.round?.id ?? ""}`} item={item} index={i} />
      ))}
    </Shelf>
  );
}

function NeedCard({ item, index }) {
  const kind = NEED[item.kind];
  const copy = kind.copy(item);
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring(0.05 + index * 0.05)}
      className="shrink-0 snap-start"
    >
      <Link
        to={copy.to}
        className={clsx(
          "group flex h-[372px] w-[296px] flex-col rounded-[28px] bg-[var(--tint)] p-7 transition-[translate,box-shadow] duration-300 ease-[var(--ease-spring)] hover:-translate-y-1 hover:shadow-lift sm:w-[316px]",
          kind.tint,
        )}
      >
        <IconTile icon={kind.icon} gradient={kind.gradient} size={48} />
        <p className={clsx("mt-6 text-[12px] leading-4 font-semibold tracking-[0.06em] uppercase", kind.ink)}>
          {kind.eyebrow}
        </p>
        <h3 className="mt-2 line-clamp-3 text-[26px] leading-[1.12] font-bold tracking-[-0.03em] text-balance">
          {copy.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-[15px] leading-[1.4] text-ink-2">{copy.body}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="min-w-0 flex-1">
            <NeedFooter item={item} ink={kind.ink} />
          </div>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/85 text-canvas transition-transform duration-300 ease-[var(--ease-spring)] group-hover:translate-x-0.5">
            <ArrowRight className="size-4" />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

function NeedFooter({ item, ink }) {
  if (item.kind === "test_running" || (item.kind === "results" && item.round.round_type === "test")) {
    const pct = item.total ? Math.round((100 * item.done) / item.total) : 0;
    return (
      <div>
        <p className="text-[14px] text-ink-2">
          <span className="text-[22px] leading-none font-bold tracking-[-0.02em] text-ink tabular-nums">{item.done}</span>{" "}
          of {item.total} finished
        </p>
        <div className="mt-2.5 h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
          <motion.div
            className={clsx("h-full rounded-full bg-current", ink)}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={spring(0.3)}
          />
        </div>
      </div>
    );
  }
  if (!item.people?.length) return null;
  const total = item.count ?? item.total ?? item.people.length;
  const shown = item.people.slice(0, total > 3 ? 2 : 3);
  return (
    <ul className="space-y-2">
      {shown.map((p) => (
        <li key={p.id} className="flex min-w-0 items-center gap-2.5">
          <span className="rounded-full ring-2 ring-[var(--tint)]">
            <Avatar name={p.name} src={p.avatar} size={28} />
          </span>
          <span className="truncate text-[14px] font-medium">{p.name}</span>
        </li>
      ))}
      {total > shown.length && (
        <li className="flex items-center gap-2.5 text-[14px] text-ink-2">
          <AvatarStack
            people={item.people.slice(shown.length, shown.length + 2)}
            size={28}
            max={2}
            ring="ring-[var(--tint)]"
          />
          and {total - shown.length} more
        </li>
      )}
    </ul>
  );
}
