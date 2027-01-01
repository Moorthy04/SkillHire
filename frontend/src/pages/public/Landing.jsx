import clsx from "clsx";
import {
  ArrowRight,
  Bell,
  Brain,
  Briefcase,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileSignature,
  Flag,
  GripVertical,
  ListChecks,
  MonitorUp,
  ScanFace,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useRef } from "react";

import { useTitle } from "@/components/domain";
import { Reveal } from "@/components/site/Reveal";
import { Avatar, ButtonLink, Handnote, Marker, Scribble, Squiggle } from "@/components/ui";

/* ------------------------------------------------------------------ small parts */

function SectionHeading({ lead, rest, className, align = "left" }) {
  return (
    <h2 className={clsx("text-section max-w-3xl text-balance", align === "center" && "mx-auto text-center", className)}>
      <span>{lead}</span> <span className="tone-2">{rest}</span>
    </h2>
  );
}

function Chip({ className, children }) {
  return (
    <span
      className={clsx(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-semibold whitespace-nowrap",
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ hero product preview */

const BOARD = [
  {
    title: "Applied",
    count: 48,
    tone: "bg-[#8e8e93]",
    tint: "bg-[#767680]/[0.08]",
    cards: [
      { name: "Aisha Khan", note: "Résumé · 3 yrs Python" },
      { name: "Rahul Verma", note: "Résumé · Fresher" },
    ],
  },
  {
    title: "Aptitude",
    count: 31,
    tone: "bg-[#bf5af2]",
    tint: "bg-[#bf5af2]/[0.1]",
    cards: [
      { name: "Meera Iyer", score: 92, note: "Submitted · 0 flags" },
      { name: "Joel Thomas", score: 81, note: "Submitted · 1 flag", flag: true },
    ],
  },
  {
    title: "Coding",
    count: 12,
    tone: "bg-[#30d158]",
    tint: "bg-[#30d158]/[0.1]",
    cards: [
      { name: "Sana Mirza", score: 100, note: "10 of 10 tests passed" },
      { name: "Kiran Rao", score: 70, note: "7 of 10 tests passed" },
    ],
  },
  {
    title: "Live practical",
    count: 5,
    tone: "bg-[#ff9f0a]",
    tint: "bg-[#ff9f0a]/[0.12]",
    cards: [{ name: "Neha Gupta", note: "Today · 3:30 PM", live: true }],
  },
  {
    title: "Offer",
    count: 2,
    tone: "bg-[#0a84ff]",
    tint: "bg-[#0a84ff]/[0.09]",
    cards: [{ name: "Arjun Mehta", note: "Accepted", offer: true }],
  },
];

function BoardCard({ card, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.6, delay }}
      className="rounded-2xl bg-surface p-3 text-ink shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_2px_6px_rgb(0_0_0/0.05)] dark:bg-elevated dark:shadow-[0_0_0_0.5px_var(--hairline)]"
    >
      <div className="flex items-center gap-2">
        <Avatar name={card.name} size={26} />
        <span className="truncate text-[13px] font-semibold">{card.name}</span>
        {card.score != null && (
          <Chip
            className={clsx(
              "ml-auto",
              card.score >= 80 ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
            )}
          >
            {card.score}%
          </Chip>
        )}
        {card.live && (
          <Chip className="ml-auto bg-violet-soft text-violet">
            <span className="size-1.5 animate-pulse rounded-full bg-current" />
            Live
          </Chip>
        )}
        {card.offer && (
          <Chip className="ml-auto bg-success-soft text-success">
            <Check className="size-3" strokeWidth={3} />
            Hired
          </Chip>
        )}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-ink-2">
        {card.flag && <Flag className="size-3 text-warning" />}
        {card.note}
      </div>
    </motion.div>
  );
}

function ProductPreview() {
  return (
    <div className="relative mx-auto max-w-[1120px]">
      <div className="rounded-[34px] bg-gradient-to-br from-[#ff7eb3] via-[#a678ff] to-[#4aa8ff] p-3 shadow-[0_40px_80px_-30px_rgb(94_92_230/0.55)] sm:p-5">
        <div className="overflow-hidden rounded-[24px] bg-canvas shadow-[0_0_0_0.5px_var(--hairline)]">
          <div className="flex h-10 items-center gap-2 border-b border-hairline bg-surface/80 px-4">
            <span className="size-3 rounded-full bg-[#ff5f57]" />
            <span className="size-3 rounded-full bg-[#febc2e]" />
            <span className="size-3 rounded-full bg-[#28c840]" />
            <span className="mx-auto hidden rounded-full bg-fill px-16 py-1 text-[11px] text-ink-3 sm:block">
              skillhire · Backend Engineer
            </span>
          </div>
          <div className="flex items-end justify-between gap-4 px-5 pt-5 sm:px-7">
            <div>
              <div className="text-[12px] font-medium text-ink-3">Lumen Labs · Hiring pipeline</div>
              <div className="text-[22px] font-bold tracking-[-0.03em] text-ink sm:text-[26px]">
                Backend Engineer
              </div>
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <Chip className="bg-success-soft text-success">
                <span className="size-1.5 rounded-full bg-current" />
                Live
              </Chip>
              <Chip className="bg-fill text-ink-2">98 applicants</Chip>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 overflow-hidden px-5 pt-5 pb-7 [mask-image:linear-gradient(to_bottom,black_70%,transparent)] sm:grid-cols-3 sm:px-7 lg:grid-cols-5">
            {BOARD.map((col, ci) => (
              <div
                key={col.title}
                className={clsx(
                  "min-w-0 rounded-[18px] p-1.5",
                  col.tint,
                  ci > 1 && "hidden sm:block",
                  ci > 2 && "sm:hidden lg:block",
                )}
              >
                <div className="mb-1.5 flex h-7 items-center gap-2 px-1.5 text-[12px] font-semibold text-ink">
                  <span className={clsx("size-2 rounded-full", col.tone)} />
                  {col.title}
                  <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-surface px-1.5 text-[11px] font-semibold text-ink-2 tabular-nums shadow-[0_1px_2px_rgb(0_0_0/0.08)] dark:bg-elevated">
                    {col.count}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {col.cards.map((c, i) => (
                    <BoardCard key={c.name} card={c} delay={0.35 + ci * 0.08 + i * 0.05} />
                  ))}
                  <div className="h-12 rounded-[14px] border border-dashed border-hairline" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* a floating notification, like the real one HR gets */}
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", bounce: 0.25, duration: 0.7, delay: 1.1 }}
        className="material absolute -right-2 -bottom-6 hidden w-[300px] items-start gap-3 rounded-2xl p-3.5 md:flex lg:-right-8"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-white">
          <Bell className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold">Sana Mirza qualified for Live practical</span>
          <span className="block text-[12px] text-ink-2">Coding round · scored 100%</span>
        </span>
      </motion.div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden pt-10 pb-24 sm:pt-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(60%_50%_at_50%_0%,rgb(94_92_230/0.12),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1200px] px-5 text-center">
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.9, delay: 0.05 }}
          className="text-hero mx-auto max-w-5xl text-balance"
        >
          Hire on skill.
          <br />
          <span className="text-brand pr-1">End to end.</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.9, delay: 0.12 }}
          className="mx-auto mt-7 max-w-2xl text-[19px] leading-[1.5] text-ink-2 sm:text-[21px]"
        >
          Post the job, run every round and send the offer.
          <br className="max-sm:hidden" /> One place for the <Scribble delay={0.9}>whole hire</Scribble>.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.9, delay: 0.18 }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
        >
          <ButtonLink to="/register?role=hr" size="lg" iconRight={<ArrowRight className="size-[18px]" />}>
            Start hiring
          </ButtonLink>
          <ButtonLink to="/jobs" size="lg" variant="outline">
            Find a job
          </ButtonLink>
        </motion.div>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0, duration: 1.1, delay: 0.25 }}
        className="relative mt-16 px-5 sm:mt-20"
      >
        <div className="relative mx-auto max-w-[1120px]">
          <Handnote arrow="down-right" className="absolute bottom-[calc(100%+6px)] left-[2%] hidden lg:flex" delay={1.2}>
            Your hiring board,
            <br />
            live
          </Handnote>
          <Handnote
            arrow="up-right"
            tilt={2}
            className="absolute top-[calc(100%+6px)] right-[292px] hidden lg:flex"
            delay={1.6}
          >
            Told the moment
            <br />
            it happens
          </Handnote>
          <ProductPreview />
        </div>
      </motion.div>
    </section>
  );
}

/* ------------------------------------------------------------------ rounds shelf */

function AptitudeVignette() {
  return (
    <div className="rounded-2xl bg-surface p-4 text-ink shadow-[0_10px_30px_-10px_rgb(0_60_160/0.3)] dark:bg-elevated">
      <div className="flex items-center justify-between text-[11px] font-semibold text-ink-3">
        Question 7 of 25
        <Chip className="bg-fill font-mono text-ink">
          <Timer className="size-3" />
          18:42
        </Chip>
      </div>
      <div className="mt-2 text-[13px] leading-snug font-medium">A train covers 240 km in 3 hours. Its speed is…</div>
      <div className="mt-3 space-y-1.5">
        {["60 km/h", "80 km/h", "90 km/h"].map((o, i) => (
          <div
            key={o}
            className={clsx(
              "flex items-center gap-2 rounded-xl px-2.5 py-2 text-[12px]",
              i === 1 ? "bg-accent-soft font-semibold text-accent ring-1 ring-accent" : "bg-fill",
            )}
          >
            <span
              className={clsx(
                "grid size-5 place-items-center rounded-full text-[10px] font-bold",
                i === 1 ? "bg-accent text-white" : "bg-fill-2 text-ink-2",
              )}
            >
              {i === 1 ? <Check className="size-3" strokeWidth={3} /> : "ABC"[i]}
            </span>
            {o}
          </div>
        ))}
      </div>
    </div>
  );
}

function McqVignette() {
  return (
    <div className="rounded-2xl bg-surface p-4 text-ink shadow-[0_10px_30px_-10px_rgb(90_40_160/0.3)] dark:bg-elevated">
      <div className="text-[11px] font-semibold text-violet">Select all that apply</div>
      <div className="mt-1.5 text-[13px] leading-snug font-medium">Which of these are idempotent HTTP methods?</div>
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {[
          ["GET", true],
          ["POST", false],
          ["PUT", true],
          ["DELETE", true],
        ].map(([m, on]) => (
          <div
            key={m}
            className={clsx(
              "flex items-center gap-2 rounded-xl px-2.5 py-2 font-mono text-[12px]",
              on ? "bg-violet-soft font-semibold text-violet" : "bg-fill",
            )}
          >
            <span
              className={clsx(
                "grid size-4 place-items-center rounded-[5px]",
                on ? "bg-[#bf5af2] text-white" : "bg-fill-2",
              )}
            >
              {on && <Check className="size-3" strokeWidth={3} />}
            </span>
            {m}
          </div>
        ))}
      </div>
    </div>
  );
}

function CodeVignette() {
  return (
    <div className="overflow-hidden rounded-2xl bg-[#0d0d10] font-mono text-[11.5px] leading-[1.7] text-[#e5e5ea] shadow-[0_0_0_0.5px_rgb(255_255_255/0.08)]">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-3.5 py-2 text-[10.5px] text-white/45">
        two_sum.py
        <span className="ml-auto rounded-md bg-white/[0.07] px-1.5 py-0.5">Python 3</span>
      </div>
      <pre className="px-3.5 py-3">
        <span className="text-[#ff7ab2]">def</span> <span className="text-[#6bdfff]">two_sum</span>(nums, target):{"\n"}
        {"    "}seen = {"{}"}
        {"\n"}
        {"    "}
        <span className="text-[#ff7ab2]">for</span> i, n <span className="text-[#ff7ab2]">in</span>{" "}
        <span className="text-[#dabaff]">enumerate</span>(nums):{"\n"}
        {"        "}
        <span className="text-[#ff7ab2]">if</span> target - n <span className="text-[#ff7ab2]">in</span> seen:{"\n"}
        {"            "}
        <span className="text-[#ff7ab2]">return</span> seen[target - n], i{"\n"}
        {"        "}seen[n] = i
      </pre>
      <div className="flex items-center gap-2 border-t border-white/[0.06] px-3.5 py-2.5 font-sans text-[11.5px]">
        <span className="grid size-4 place-items-center rounded-full bg-[#30d158] text-black">
          <Check className="size-3" strokeWidth={3} />
        </span>
        <span className="font-semibold text-white">10 of 10 hidden tests passed</span>
        <span className="ml-auto text-white/45">41 ms</span>
      </div>
    </div>
  );
}

function LiveVignette() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#1d1d1f] p-2 shadow-[0_10px_30px_-10px_rgb(160_80_0/0.35)]">
      <div className="rounded-xl bg-[#2c2c2e] p-3">
        <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-white/70">
          <MonitorUp className="size-3.5" />
          Neha is sharing her screen
        </div>
        <div className="mt-2 space-y-1.5">
          <div className="h-2 w-3/4 rounded-full bg-white/15" />
          <div className="h-2 w-1/2 rounded-full bg-[#ff9f0a]/50" />
          <div className="h-2 w-2/3 rounded-full bg-white/15" />
          <div className="h-2 w-2/5 rounded-full bg-[#64d2ff]/50" />
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="relative grid h-14 flex-1 place-items-center rounded-xl bg-gradient-to-br from-[#5e5ce6] to-[#bf5af2]">
          <Avatar name="Neha Gupta" size={30} />
          <span className="absolute bottom-1 left-1.5 text-[9.5px] font-medium text-white/90">Neha</span>
        </div>
        <div className="relative grid h-14 flex-1 place-items-center rounded-xl bg-gradient-to-br from-[#ff9f0a] to-[#ff375f]">
          <Avatar name="Arjun Nair" size={30} />
          <span className="absolute bottom-1 left-1.5 text-[9.5px] font-medium text-white/90">You</span>
        </div>
      </div>
      <Chip className="absolute top-3.5 right-3.5 bg-[#ff453a] text-white">
        <span className="size-1.5 animate-pulse rounded-full bg-white" />
        LIVE
      </Chip>
    </div>
  );
}

function InterviewVignette() {
  const rows = [
    ["Problem solving", 4],
    ["Communication", 5],
    ["System design", 3],
  ];
  return (
    <div className="rounded-2xl bg-surface p-4 text-ink shadow-[0_10px_30px_-10px_rgb(0_120_60/0.3)] dark:bg-elevated">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold">Scorecard</span>
        <Chip className="bg-success-soft text-success">Strong yes</Chip>
      </div>
      <div className="mt-3 space-y-2.5">
        {rows.map(([label, n]) => (
          <div key={label} className="flex items-center justify-between gap-3 text-[12px]">
            <span className="text-ink-2">{label}</span>
            <span className="flex gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={clsx("size-2.5 rounded-full", i <= n ? "bg-[#30d158]" : "bg-fill-2")} />
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const ROUNDS = [
  {
    key: "aptitude",
    icon: <Brain />,
    name: "Aptitude",
    pitch: "Timed reasoning tests, scored the moment they're submitted.",
    card: "bg-[#e3efff] dark:bg-[#0b1a2e]",
    eyebrow: "text-[#0066cc] dark:text-[#64b5ff]",
    vignette: <AptitudeVignette />,
  },
  {
    key: "mcq",
    icon: <ListChecks />,
    name: "Technical MCQ",
    pitch: "Single and multiple answers, negative marking if you want it.",
    card: "bg-[#f1e6ff] dark:bg-[#1e0f2e]",
    eyebrow: "text-[#8944ab] dark:text-[#da8fff]",
    vignette: <McqVignette />,
  },
  {
    key: "coding",
    icon: <Code2 />,
    name: "Coding",
    pitch: "Real code, five languages, hidden test cases and partial credit.",
    card: "bg-[#1d1d1f] text-white",
    eyebrow: "text-[#64d2ff]",
    muted: "text-white/60",
    vignette: <CodeVignette />,
  },
  {
    key: "live",
    icon: <MonitorUp />,
    name: "Live practical",
    pitch: "The candidate shares their screen and solves it live, with you watching.",
    card: "bg-[#ffecd9] dark:bg-[#2e1a08]",
    eyebrow: "text-[#b25000] dark:text-[#ffb340]",
    vignette: <LiveVignette />,
  },
  {
    key: "interview",
    icon: <Users />,
    name: "Interview",
    pitch: "One-on-one video interviews with a rubric everyone scores the same way.",
    card: "bg-[#dff7e6] dark:bg-[#08261a]",
    eyebrow: "text-[#248a3d] dark:text-[#30d158]",
    vignette: <InterviewVignette />,
  },
];

function RoundsShelf() {
  const shelf = useRef(null);
  const scroll = (dir) => shelf.current?.scrollBy({ left: dir * 380, behavior: "smooth" });
  return (
    <section id="how" className="scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto flex max-w-[1200px] items-end justify-between gap-6 px-5">
        <Reveal>
          <SectionHeading
            lead="The rounds."
            rest={
              <>
                Every one of them runs <Scribble>right here</Scribble>.
              </>
            }
          />
        </Reveal>
        <div className="hidden gap-2 sm:flex">
          <button
            type="button"
            aria-label="Previous rounds"
            onClick={() => scroll(-1)}
            className="grid size-10 place-items-center rounded-full bg-fill text-ink transition-colors hover:bg-fill-2"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            aria-label="More rounds"
            onClick={() => scroll(1)}
            className="grid size-10 place-items-center rounded-full bg-fill text-ink transition-colors hover:bg-fill-2"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <div
        ref={shelf}
        className="mt-10 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-6 [scrollbar-width:none] xl:scroll-px-[max(1.25rem,calc((100vw-1200px)/2+1.25rem))] xl:px-[max(1.25rem,calc((100vw-1200px)/2+1.25rem))] [&::-webkit-scrollbar]:hidden"
      >
        {ROUNDS.map((r, i) => (
          <Reveal key={r.key} delay={i * 0.05} y={16} className="snap-start">
            <article
              className={clsx(
                "card-lift flex h-[480px] w-[320px] shrink-0 flex-col rounded-[28px] p-7 sm:w-[360px]",
                r.card,
              )}
            >
              <div className={clsx("flex items-center gap-2 text-[13px] font-semibold [&_svg]:size-4", r.eyebrow)}>
                {r.icon}
                Round {i + 1}
              </div>
              <h3 className="mt-3 text-[28px] leading-[1.1] font-bold tracking-[-0.03em]">{r.name}</h3>
              <p className={clsx("mt-2 text-[16px] leading-[1.45]", r.muted ?? "text-ink-2")}>{r.pitch}</p>
              <div className="mt-auto">{r.vignette}</div>
            </article>
          </Reveal>
        ))}
        <div className="w-px shrink-0" />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ for companies */

function Tile({ className, title, body, children, center }) {
  return (
    <Reveal y={16} className={clsx("card flex flex-col overflow-hidden rounded-[28px] p-7", className)}>
      <h3 className="text-[21px] leading-[1.2] font-bold tracking-[-0.025em]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[15px] text-ink-2">{body}</p>
      <div className={clsx("mt-6 flex flex-1 flex-col", center ? "justify-center" : "justify-end")}>{children}</div>
    </Reveal>
  );
}

function PipelineBuilderVignette() {
  /* the card being dragged sits a little out of line, as if mid-move */
  const rows = [
    ["Aptitude", "Top 50%", "bg-[#0a84ff]", <Brain key="i" />],
    ["Coding", "Score ≥ 70%", "bg-[#5e5ce6]", <Code2 key="i" />],
    ["Live practical", "Top 10", "bg-[#bf5af2]", <MonitorUp key="i" />],
    ["Interview", "HR decides", "bg-[#30d158]", <Users key="i" />],
  ];
  return (
    <div className="space-y-2">
      {rows.map(([name, rule, tone, icon], i) => (
        <div
          key={name}
          className={clsx(
            "flex items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2.5 shadow-[0_0_0_0.5px_var(--hairline)]",
            i === 1 && "translate-x-3 rotate-[0.6deg] bg-surface shadow-lift",
          )}
        >
          <GripVertical className="size-4 text-ink-3" />
          <span className={clsx("grid size-8 place-items-center rounded-xl text-white [&_svg]:size-4", tone)}>
            {icon}
          </span>
          <span className="text-[14px] font-semibold">{name}</span>
          <span className="ml-auto rounded-full bg-fill px-2.5 py-1 text-[12px] font-medium text-ink-2">{rule}</span>
        </div>
      ))}
    </div>
  );
}

function CutoffVignette() {
  const bars = [8, 14, 22, 34, 46, 58, 64, 52, 38, 26, 16, 9];
  return (
    <div>
      <div className="relative flex h-28 items-end gap-1.5">
        {bars.map((h, i) => (
          <div
            key={i}
            className={clsx("flex-1 rounded-t-md", i >= 7 ? "bg-accent" : "bg-fill-2")}
            style={{ height: `${h + 30}%` }}
          />
        ))}
        <div className="absolute inset-y-0 left-[57.5%] w-0.5 rounded-full bg-ink">
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-canvas">
            70%
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[13px]">
        <span className="text-ink-2">Cutoff · score ≥ 70%</span>
        <span className="font-semibold text-accent">12 qualify</span>
      </div>
    </div>
  );
}

function FormVignette() {
  return (
    <div className="space-y-3">
      {[
        ["Notice period", "30 days"],
        ["Portfolio link", "github.com/sana"],
      ].map(([label, value]) => (
        <div key={label} className="relative rounded-xl border border-field/60 px-3.5 pt-3 pb-2.5 text-[14px]">
          <span className="absolute -top-2 left-2.5 bg-surface px-1 text-[11px] text-ink-2">{label}</span>
          {value}
        </div>
      ))}
      <div className="flex items-center gap-2 rounded-xl bg-fill px-3.5 py-2.5 text-[13px] text-ink-2">
        <FileSignature className="size-4" /> Upload a cover letter (PDF)
      </div>
    </div>
  );
}

function OfferVignette() {
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <div className="absolute inset-0 translate-x-2 translate-y-2 rotate-3 rounded-xl bg-surface-2 shadow-card" />
      <div className="relative rounded-xl bg-surface p-5 text-ink shadow-lift dark:bg-elevated">
        <div className="text-[10px] font-semibold tracking-[0.12em] text-ink-3 uppercase">Offer of employment</div>
        <div className="mt-2 text-[15px] font-bold tracking-[-0.02em]">Dear Sana,</div>
        <div className="mt-2 space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-fill-2" />
          <div className="h-1.5 w-5/6 rounded-full bg-fill-2" />
          <div className="h-1.5 w-4/6 rounded-full bg-fill-2" />
        </div>
        <div className="mt-4 flex items-end justify-between">
          <span className="font-display text-[22px] text-[#5e5ce6] italic dark:text-[#8e8cff]">Maya R.</span>
          <Chip className="bg-success-soft text-success">
            <Check className="size-3" strokeWidth={3} />
            Accepted
          </Chip>
        </div>
      </div>
    </div>
  );
}

function TeamVignette() {
  const team = [
    ["Maya Rao", "Owner"],
    ["Arjun Nair", "Interviewer"],
    ["Priya Shah", "Recruiter"],
  ];
  return (
    <div className="space-y-2.5">
      {team.map(([name, role]) => (
        <div key={name} className="flex items-center gap-3">
          <Avatar name={name} size={34} />
          <span className="text-[14px] font-medium">{name}</span>
          <span className="ml-auto text-[13px] text-ink-2">{role}</span>
        </div>
      ))}
    </div>
  );
}

function ForCompanies() {
  return (
    <section id="companies" className="scroll-mt-20 bg-surface-2 py-24 sm:py-32">
      <div className="mx-auto max-w-[1200px] px-5">
        <Reveal>
          <SectionHeading
            lead="For companies."
            rest={
              <>
                From the job post to the signed offer, <Marker>without the tool juggling.</Marker>
              </>
            }
          />
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-6">
          <Tile
            className="md:col-span-4 md:row-span-2"
            center
            title="Design the pipeline once."
            body="Pick the rounds, put them in order, add the questions and set a cutoff for each. SkillHire runs it for every applicant."
          >
            <PipelineBuilderVignette />
          </Tile>
          <Tile
            className="md:col-span-2"
            title="Cutoffs you can see."
            body="Preview who passes before you commit, then override anyone you like."
          >
            <CutoffVignette />
          </Tile>
          <Tile
            className="md:col-span-2"
            title="Your form, your questions."
            body="Add any fields or uploads the role needs."
          >
            <FormVignette />
          </Tile>
          <Tile className="md:col-span-3" title="Offers in a click." body="A PDF letter from your template, accepted on the platform.">
            <OfferVignette />
          </Tile>
          <Tile
            className="md:col-span-3"
            title="Bring the whole team."
            body="Owners, recruiters and interviewers, each with the right access."
          >
            <TeamVignette />
          </Tile>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ for job seekers */

const TIMELINE = [
  { label: "Applied", note: "12 Jan", state: "done" },
  { label: "Aptitude test", note: "Qualified", state: "done" },
  { label: "Coding round", note: "Opens today · 60 min", state: "next" },
  { label: "Interview", note: "", state: "later" },
  { label: "Offer", note: "", state: "later" },
];

function ApplicationPhone() {
  return (
    <div className="relative mx-auto w-full max-w-[380px]">
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgb(41_151_255/0.18),transparent)]" />
      <div className="relative rounded-[40px] bg-[#1d1d1f] p-2.5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.5)]">
        <div className="rounded-[32px] bg-canvas px-5 pt-6 pb-7">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-[#64d2ff] to-[#0a84ff] text-[17px] font-bold text-white">
              L
            </span>
            <div>
              <div className="text-[16px] font-bold tracking-[-0.02em]">Backend Engineer</div>
              <div className="text-[13px] text-ink-2">Lumen Labs · Chennai</div>
            </div>
          </div>
          <ol className="mt-6">
            {TIMELINE.map((t, i) => (
              <li key={t.label} className="relative flex gap-3.5 pb-5 last:pb-0">
                {i < TIMELINE.length - 1 && (
                  <span
                    className={clsx(
                      "absolute top-7 bottom-0 left-[13px] w-0.5 rounded-full",
                      t.state === "done" ? "bg-success" : "bg-fill-2",
                    )}
                  />
                )}
                <span
                  className={clsx(
                    "relative grid size-7 shrink-0 place-items-center rounded-full",
                    t.state === "done" && "bg-success text-white",
                    t.state === "next" && "bg-accent text-white ring-4 ring-accent-soft",
                    t.state === "later" && "bg-fill-2",
                  )}
                >
                  {t.state === "done" && <Check className="size-3.5" strokeWidth={3} />}
                  {t.state === "next" && <span className="size-2 rounded-full bg-white" />}
                </span>
                <div className="min-w-0 pt-0.5">
                  <div className={clsx("text-[15px] font-semibold", t.state === "later" && "text-ink-3")}>
                    {t.label}
                  </div>
                  {t.note && <div className="text-[13px] text-ink-2">{t.note}</div>}
                  {t.state === "next" && (
                    <span className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-medium text-white">
                      Start round
                      <ArrowRight className="size-4" />
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function ForCandidates() {
  const points = [
    {
      icon: <Briefcase />,
      title: "One profile, every application",
      body: "Your résumé, skills and experience go with you. Apply in a minute.",
    },
    {
      icon: <Bell />,
      title: "Always know where you stand",
      body: "Every round, result and decision shows up the moment it happens.",
    },
    {
      icon: <ShieldCheck />,
      title: "Judged on the work",
      body: "Every candidate gets the same questions, the same timer and the same rubric.",
    },
  ];
  return (
    <section id="candidates" className="scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto grid max-w-[1200px] items-center gap-16 px-5 lg:grid-cols-2">
        <div>
          <Reveal>
            <SectionHeading
              lead="For job seekers."
              rest={
                <>
                  Always know <Scribble>what's next</Scribble>.
                </>
              }
            />
          </Reveal>
          <div className="mt-10 space-y-7">
            {points.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.06} y={12} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent [&_svg]:size-5">
                  {p.icon}
                </span>
                <div>
                  <h3 className="text-[17px] font-semibold tracking-[-0.015em]">{p.title}</h3>
                  <p className="mt-0.5 text-[15px] text-ink-2">{p.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.2} className="mt-10">
            <ButtonLink to="/jobs" size="lg" iconRight={<ArrowRight className="size-[18px]" />}>
              Browse open roles
            </ButtonLink>
          </Reveal>
        </div>
        <Reveal y={24} className="relative">
          <Handnote arrow="down-left" tilt={3} className="absolute -top-[92px] right-[2%] z-10 hidden xl:flex" delay={0.5}>
            Every step,
            <br />
            as it happens
          </Handnote>
          <ApplicationPhone />
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ fair by design */

function FairByDesign() {
  const flags = [
    { icon: <ScanFace />, label: "No face visible", time: "10:42", tone: "text-warning dark:text-[#ff9f0a]" },
    { icon: <MonitorUp />, label: "Switched to another window", time: "10:47", tone: "text-warning dark:text-[#ff9f0a]" },
    { icon: <Camera />, label: "Webcam snapshot", time: "10:48", tone: "text-ink-3 dark:text-white/50" },
  ];
  return (
    <section
      id="fair"
      className="scroll-mt-20 bg-gradient-to-b from-[#f3f7fb] to-[#e8f0f7] py-24 text-ink sm:py-32 dark:bg-black dark:from-black dark:to-black dark:text-white"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-16 px-5 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Reveal>
            <div className="text-[15px] font-semibold text-teal dark:text-[#64d2ff]">Proctoring</div>
            <h2 className="mt-3 text-section text-balance">
              Fair by design.{" "}
              <span className="text-ink-3 dark:text-white/45">
                Flags inform people. <Marker>They never decide.</Marker>
              </span>
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.55] text-ink-2 dark:text-white/65">
              Tests run full screen with the webcam on, watermarked with the candidate's name. SkillHire notices tab
              switches, copy and paste, screenshot attempts, missing faces and background voices, and records each one
              for the hiring team to review. Face detection runs on the
              candidate's own device, and nobody is ever failed automatically.
            </p>
          </Reveal>
        </div>
        <Reveal y={20}>
          <div className="rounded-[28px] bg-white p-3 shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_24px_60px_-24px_rgb(30_60_100/0.28)] dark:bg-[#1c1c1e] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08)]">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[20px] bg-gradient-to-br from-[#f5f8fb] to-[#dfe7f0] dark:from-[#2c2c2e] dark:to-[#141416]">
              <div className="absolute inset-0 grid place-items-center">
                <div className="relative">
                  <Avatar name="Meera Iyer" size={88} />
                  <span className="absolute -inset-4 rounded-[30px] border-2 border-[#28c34f]/80 dark:border-[#30d158]/80" />
                </div>
              </div>
              <Chip className="absolute top-3 left-3 bg-white/75 text-ink shadow-[0_0_0_0.5px_rgb(0_0_0/0.06)] backdrop-blur dark:bg-black/50 dark:text-white dark:shadow-none">
                <span className="size-1.5 rounded-full bg-[#30d158]" />
                Face visible
              </Chip>
              <Chip className="absolute top-3 right-3 bg-white/75 font-mono text-ink shadow-[0_0_0_0.5px_rgb(0_0_0/0.06)] backdrop-blur dark:bg-black/50 dark:text-white dark:shadow-none">
                <Timer className="size-3" />
                23:15
              </Chip>
            </div>
            <div className="mt-3 space-y-1 px-1 pb-1">
              {flags.map((f) => (
                <div key={f.label} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] hover:bg-fill dark:hover:bg-white/[0.04]">
                  <span className={clsx("[&_svg]:size-4", f.tone)}>{f.icon}</span>
                  <span className="text-ink/85 dark:text-white/85">{f.label}</span>
                  <span className="ml-auto font-mono text-[12px] text-ink-3 dark:text-white/40">{f.time}</span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ a note from us */

function Note() {
  return (
    <section className="py-24 sm:py-32">
      <Reveal y={20} className="relative mx-auto max-w-[760px] px-5">
        <div className="absolute inset-x-10 top-3 bottom-[-12px] rotate-[1.6deg] rounded-[6px] bg-surface shadow-card" />
        <div className="absolute inset-x-7 top-1 bottom-[-6px] -rotate-[0.8deg] rounded-[6px] bg-surface shadow-card" />
        <article className="relative rounded-[6px] bg-surface px-8 py-12 text-[18px] leading-[1.65] text-ink/85 shadow-lift sm:px-16 sm:py-16">
          <p className="font-semibold text-ink">Hey there,</p>
          <p className="mt-5">
            Hiring usually happens in five places at once. A job board for applications, a spreadsheet to track them, a
            test site for aptitude, a video app for interviews, and a document for the offer letter.
          </p>
          <p className="mt-5">
            Every hand-off loses something. The best candidate slips through a crack, decisions get made on gut
            feeling, and the person applying is left refreshing their inbox, wondering where they stand.
          </p>
          <p className="mt-5">
            We built SkillHire so <Marker>the whole hire lives in one place</Marker>. You decide the rounds and the bar for
            each. Every candidate gets the same fair shot, and everyone can see what happens next.
          </p>
          <p className="mt-5">
            <Scribble>Hire on skill.</Scribble> That's the whole idea.
          </p>
          <p className="font-display mt-8 text-[30px] leading-none text-[#5e5ce6] italic dark:text-[#8e8cff]">The SkillHire team</p>
        </article>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ final call */

function FinalCta() {
  return (
    <section className="px-5 pb-24 sm:pb-32">
      <Reveal
        y={20}
        className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[36px] bg-gradient-to-br from-[#0a84ff] via-[#5e5ce6] to-[#bf5af2] px-6 py-20 text-center text-white sm:py-24"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgb(255_255_255/0.28),transparent_60%)]"
        />
        <img src="/brand/skillhire.svg" alt="" className="relative mx-auto size-20 drop-shadow-xl" />
        <h2 className="relative mx-auto mt-7 max-w-3xl text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.04] font-bold tracking-[-0.04em] text-balance">
          Your next great hire is one pipeline away.
        </h2>
        <p className="relative mx-auto mt-5 max-w-xl text-[18px] text-white/80">
          Set up your company in minutes. Draft your first job today.
        </p>
        <div className="relative mt-9 flex flex-wrap justify-center gap-3">
          <ButtonLink
            to="/register?role=hr"
            size="lg"
            className="!bg-white !text-[#1d1d1f] !shadow-[0_10px_30px_-10px_rgb(0_0_0/0.4)] hover:!bg-white/90"
          >
            Start hiring
          </ButtonLink>
          <ButtonLink to="/jobs" size="lg" variant="ghost" className="!text-white hover:!bg-white/15">
            Find a job
            <ArrowRight className="size-[18px]" />
          </ButtonLink>
        </div>
        <div className="relative mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] text-white/75">
          {[
            [<SlidersHorizontal key="i" />, "Custom rounds and cutoffs"],
            [<ShieldCheck key="i" />, "Fair proctoring"],
            [<FileSignature key="i" />, "PDF offer letters"],
          ].map(([icon, text]) => (
            <span key={text} className="flex items-center gap-1.5 [&_svg]:size-4">
              {icon}
              {text}
            </span>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ page */

export default function PublicLanding() {
  useTitle("Hire on skill, end to end");
  return (
    <>
      <Hero />
      <Squiggle className="mt-10 -mb-8" />
      <RoundsShelf />
      <ForCompanies />
      <ForCandidates />
      <FairByDesign />
      <Squiggle className="pt-20 sm:pt-24 -mb-8 sm:-mb-12" />
      <Note />
      <FinalCta />
    </>
  );
}
