import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowRight,
  Brain,
  Briefcase,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Code2,
  FileSignature,
  ListChecks,
  MonitorPlay,
  ScanFace,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { useTitle } from "@/components/domain";
import { Reveal } from "@/components/site/Reveal";
import { ButtonLink } from "@/components/ui";
import { api } from "@/lib/api";

const STEPS = [
  {
    label: "Post a job",
    icon: <Briefcase />,
    caption: "HR describes the role, the form and every round with its cutoff.",
  },
  { label: "Apply", icon: <UserRound />, caption: "Candidates apply in minutes with a reusable profile and resume." },
  { label: "Aptitude", icon: <Brain />, caption: "A timed, proctored aptitude test scores everyone the same way." },
  {
    label: "Coding",
    icon: <Code2 />,
    caption: "Real code runs against hidden test cases, in the language they choose.",
  },
  {
    label: "Live practical",
    icon: <MonitorPlay />,
    caption: "Share a screen, solve a real task, while the interviewer watches.",
  },
  { label: "Interview", icon: <Users />, caption: "A one-on-one conversation, scored on a shared scorecard." },
  { label: "Offer", icon: <FileSignature />, caption: "A polished PDF offer, accepted with one click." },
];

function Pipeline() {
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const inView = useInView(ref, { margin: "-100px" });

  useEffect(() => {
    if (!inView) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % STEPS.length), 1800);
    return () => window.clearInterval(t);
  }, [inView]);

  const progress = (active / (STEPS.length - 1)) * 100;
  return (
    <div
      ref={ref}
      className="glass relative mx-auto max-w-5xl rounded-[32px] border border-hairline p-6 shadow-float sm:p-10"
    >
      <div className="relative">
        <div className="absolute left-[7%] right-[7%] top-6 hidden h-[3px] rounded-full bg-fill-2 sm:block" />
        <motion.div
          className="absolute left-[7%] top-6 hidden h-[3px] rounded-full bg-gradient-to-r from-[#2997ff] via-[#5e5ce6] to-[#bf5af2] sm:block"
          animate={{ width: `${progress * 0.86}%` }}
          transition={{ type: "spring", stiffness: 80, damping: 20 }}
        />
        <ol className="relative grid grid-cols-4 gap-y-6 sm:grid-cols-7">
          {STEPS.map((step, i) => {
            const done = i < active;
            const current = i === active;
            return (
              <li key={step.label} className="flex flex-col items-center text-center">
                <motion.button
                  type="button"
                  onClick={() => setActive(i)}
                  animate={{ scale: current ? 1.12 : 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 22 }}
                  className={clsx(
                    "relative grid size-12 place-items-center rounded-2xl border transition-colors duration-300 [&>svg]:size-5",
                    current
                      ? "border-transparent bg-accent text-white shadow-[0_8px_24px_var(--accent-ring)]"
                      : done
                        ? "border-transparent bg-accent-soft text-accent"
                        : "border-hairline bg-surface text-ink-3",
                  )}
                  aria-label={step.label}
                >
                  {done ? <Check strokeWidth={2.5} /> : step.icon}
                  {current && (
                    <motion.span
                      layoutId="pulse"
                      className="absolute -inset-1.5 rounded-[20px] border-2 border-accent/30"
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                </motion.button>
                <span
                  className={clsx(
                    "mt-3 text-[13px] font-medium transition-colors",
                    current ? "text-ink" : "text-ink-2",
                  )}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <motion.p
        key={active}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mx-auto mt-8 max-w-xl text-center text-[17px] text-ink-2"
      >
        <span className="font-semibold text-ink">{STEPS[active].label}.</span> {STEPS[active].caption}
      </motion.p>
    </div>
  );
}

function CountUp({ value }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const count = useMotionValue(0);
  const text = useTransform(count, (v) => Math.round(v).toLocaleString("en-IN"));
  useEffect(() => {
    if (!inView) return;
    const controls = animate(count, value, { duration: 1.6, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [inView, value, count]);
  return <motion.span ref={ref}>{text}</motion.span>;
}

function Stats() {
  const { data } = useQuery({
    queryKey: ["site", "stats"],
    queryFn: () => api.get("/stats/"),
  });
  const items = [
    { label: "Verified companies", value: data?.companies },
    { label: "Open roles right now", value: data?.open_jobs },
    { label: "People hired", value: data?.hired },
  ];
  return (
    <section className="mx-auto max-w-[1120px] px-5 py-20">
      <div className="grid gap-px overflow-hidden rounded-[28px] bg-hairline sm:grid-cols-3">
        {items.map((item) => (
          <div key={item.label} className="bg-surface px-6 py-8 text-center">
            <div className="text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
              {item.value === undefined ? <span className="text-ink-3">—</span> : <CountUp value={item.value} />}
            </div>
            <div className="mt-2 text-[14px] text-ink-2">{item.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FeatureCard({ title, body, icon, children, className }) {
  return (
    <Reveal className={clsx("card flex flex-col overflow-hidden", className)}>
      <div className="p-8 pb-0">
        <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:size-5">
          {icon}
        </span>
        <h3 className="mt-5 text-title-2">{title}</h3>
        <p className="mt-2 max-w-md text-[16px] text-ink-2">{body}</p>
      </div>
      <div className="mt-8 flex flex-1 items-end px-8 pb-8">{children}</div>
    </Reveal>
  );
}

function ProctorMock() {
  return (
    <div className="w-full rounded-2xl border border-hairline bg-canvas p-4">
      <div className="flex gap-3">
        <div className="relative aspect-[4/3] w-36 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#1d1d1f] to-[#3a3a3c]">
          <ScanFace
            className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-white/70"
            strokeWidth={1.2}
          />
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white">
            <span className="size-1.5 animate-pulse rounded-full bg-[#ff453a]" /> REC
          </span>
          <span className="absolute bottom-2 left-2 rounded-full bg-[#30d158]/90 px-2 py-0.5 text-[10px] font-medium text-white">
            Face detected
          </span>
        </div>
        <ul className="flex-1 space-y-2 text-[13px]">
          {[
            { t: "Full screen", ok: true },
            { t: "Camera on", ok: true },
            { t: "Tab switched · 10:42", ok: false },
            { t: "Paste blocked · 10:47", ok: false },
          ].map((row) => (
            <li key={row.t} className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2">
              {row.ok ? (
                <CheckCircle2 className="size-4 text-success" />
              ) : (
                <span className="size-2 rounded-full bg-warning" />
              )}
              <span className={row.ok ? "text-ink" : "text-ink-2"}>{row.t}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function CodeMock() {
  const lines = [
    ["def", " two_sum(nums, target):"],
    ["", "    seen = {}"],
    ["for", " i, n in enumerate(nums):"],
    ["", "        if target - n in seen:"],
    ["return", " seen[target - n], i"],
    ["", "        seen[n] = i"],
  ];
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-hairline bg-[#1d1d1f] font-mono text-[12.5px] leading-6 text-[#f5f5f7]">
      <div className="flex gap-1.5 border-b border-white/10 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
      </div>
      <pre className="overflow-hidden px-4 py-3">
        {lines.map(([kw, rest], i) => (
          <div key={i}>
            <span className="mr-4 text-white/30">{i + 1}</span>
            <span className="text-[#ff7ab2]">{kw}</span>
            {rest}
          </div>
        ))}
      </pre>
      <div className="flex flex-wrap gap-2 border-t border-white/10 px-4 py-3 font-sans text-[12px]">
        {["Sample 1", "Hidden 1", "Hidden 2", "Hidden 3"].map((t, i) => (
          <span
            key={t}
            className={clsx(
              "flex items-center gap-1 rounded-full px-2.5 py-1",
              i < 3 ? "bg-[#30d158]/20 text-[#30d158]" : "bg-[#ff453a]/20 text-[#ff6961]",
            )}
          >
            {i < 3 ? <Check className="size-3" /> : <X className="size-3" />} {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function CutoffMock() {
  const bars = [92, 88, 81, 76, 71, 64, 58, 51, 44, 37];
  return (
    <div className="w-full rounded-2xl border border-hairline bg-canvas p-5">
      <div className="flex h-32 items-end gap-2">
        {bars.map((b, i) => (
          <motion.div
            key={i}
            initial={{ height: 0 }}
            whileInView={{ height: `${b}%` }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05, type: "spring", stiffness: 120, damping: 18 }}
            className={clsx("flex-1 rounded-t-md", b >= 60 ? "bg-accent" : "bg-fill-2")}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-[13px]">
        <span className="text-ink-2">
          Cutoff · <b className="text-ink">60%</b>
        </span>
        <span className="font-medium text-accent">6 of 10 qualify</span>
      </div>
    </div>
  );
}

function OfferMock() {
  return (
    <div className="relative w-full">
      <div className="rounded-2xl border border-hairline bg-surface p-5 shadow-card">
        <div className="text-[15px] font-semibold">Offer of Employment</div>
        <div className="mt-3 space-y-2">
          <div className="h-2 w-11/12 rounded-full bg-fill-2" />
          <div className="h-2 w-4/5 rounded-full bg-fill-2" />
          <div className="h-2 w-2/3 rounded-full bg-fill-2" />
        </div>
        <div className="mt-4 flex items-center justify-between text-[13px]">
          <span className="text-ink-2">CTC</span>
          <span className="font-semibold">₹12,00,000</span>
        </div>
      </div>
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
        whileInView={{ scale: 1, opacity: 1, rotate: -6 }}
        viewport={{ once: true }}
        transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.3 }}
        className="absolute -right-2 -top-4 flex items-center gap-1.5 rounded-full bg-success px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-float"
      >
        <CheckCircle2 className="size-4" /> Accepted
      </motion.div>
    </div>
  );
}

function ScreenShareMock() {
  return (
    <div className="grid w-full grid-cols-3 gap-2">
      <div className="col-span-2 rounded-2xl border border-hairline bg-[#1d1d1f] p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] text-white/60">
          <MonitorPlay className="size-3.5" /> Candidate's screen
        </div>
        <div className="space-y-1.5">
          {[70, 85, 55, 90, 40].map((w, i) => (
            <div key={i} className="h-1.5 rounded-full bg-white/15" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {["Interviewer", "Candidate"].map((who) => (
          <div
            key={who}
            className="grid flex-1 place-items-center rounded-2xl bg-gradient-to-br from-[#5e5ce6]/80 to-[#2997ff]/80 text-[11px] font-medium text-white"
          >
            <Camera className="mb-1 size-4" />
            {who}
          </div>
        ))}
      </div>
    </div>
  );
}

function Audience({ id, eyebrow, title, points, cta, to, icon, tint }) {
  return (
    <Reveal id={id} className="card relative flex scroll-mt-24 flex-col overflow-hidden p-8 sm:p-10">
      <div
        aria-hidden
        className={clsx(
          "pointer-events-none absolute -right-24 -top-24 size-72 rounded-full opacity-60 blur-3xl",
          tint,
        )}
      />
      <span className="relative grid size-11 place-items-center rounded-2xl bg-fill text-ink [&>svg]:size-5">
        {icon}
      </span>
      <div className="relative mt-6 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-2">{eyebrow}</div>
      <h3 className="relative mt-2 text-title-2">{title}</h3>
      <ul className="relative mt-6 space-y-3 text-[15px]">
        {points.map((p) => (
          <li key={p} className="flex gap-3">
            <Check className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={2.5} />
            <span className="text-ink-2">{p}</span>
          </li>
        ))}
      </ul>
      <div className="relative mt-auto pt-8">
        <ButtonLink to={to} variant="outline" iconRight={<ArrowRight className="size-4" />}>
          {cta}
        </ButtonLink>
      </div>
    </Reveal>
  );
}

export default function PublicLanding() {
  useTitle("");
  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-14 h-[760px] bg-[radial-gradient(50%_55%_at_50%_0%,var(--accent-soft),transparent_70%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-40 h-72 w-[680px] -translate-x-1/2 rounded-full bg-[conic-gradient(from_180deg,#2997ff33,#bf5af233,#ff375f22,#2997ff33)] blur-3xl"
        />
        <div className="relative mx-auto max-w-[1120px] px-5 pb-16 pt-20 text-center sm:pt-28">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface/70 px-4 py-1.5 text-[13px] text-ink-2 backdrop-blur"
          >
            <Sparkles className="size-3.5 text-accent" /> Jobs · Assessments · Live rounds · Offers
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="text-display mx-auto mt-7 max-w-4xl"
          >
            Hiring,{" "}
            <span className="bg-gradient-to-r from-[#2997ff] via-[#5e5ce6] to-[#bf5af2] bg-clip-text text-transparent">
              end to end.
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-6 max-w-2xl text-[clamp(1.1rem,2vw,1.35rem)] leading-[1.45] text-ink-2"
          >
            Post a role, run proctored tests and real coding rounds, interview live and send the offer. One place for
            companies and candidates — no patchwork of tools.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25 }}
            className="mt-10 flex flex-wrap justify-center gap-3"
          >
            <ButtonLink to="/register" size="lg" iconRight={<ArrowRight className="size-[18px]" />}>
              Get started
            </ButtonLink>
            <ButtonLink to="/jobs" size="lg" variant="outline">
              Browse jobs
            </ButtonLink>
          </motion.div>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative px-5"
        >
          <Pipeline />
        </motion.div>
      </section>

      <Stats />

      {/* Features */}
      <section className="mx-auto max-w-[1120px] px-5 py-12">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="text-title-1">Every round, built in.</h2>
          <p className="mt-4 text-[19px] text-ink-2">
            No hand-offs to other platforms. Each step runs here, scored the same way for everyone, with the results in
            one view.
          </p>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          <FeatureCard
            icon={<ShieldCheck />}
            title="Proctored assessments"
            body="Full-screen tests with webcam, tab-switch and copy-paste checks. Anything unusual is flagged for HR, never auto-failed."
          >
            <ProctorMock />
          </FeatureCard>
          <FeatureCard
            icon={<Code2 />}
            title="Real coding, hidden tests"
            body="Candidates write and run real code in Python, JavaScript, Java or C++. Scores come from hidden test cases, not guesswork."
          >
            <CodeMock />
          </FeatureCard>
          <FeatureCard
            icon={<MonitorPlay />}
            title="Live practicals over screen share"
            body="The candidate shares their screen and solves a task revealed on the call, while the interviewer scores it live."
          >
            <ScreenShareMock />
          </FeatureCard>
          <FeatureCard
            icon={<SlidersHorizontal />}
            title="Cutoffs you control"
            body="Set a minimum score, the top N or a percentile for each round. Preview who qualifies, override if needed, then advance."
          >
            <CutoffMock />
          </FeatureCard>
          <FeatureCard
            icon={<FileSignature />}
            title="Offers in a click"
            body="Generate a branded PDF offer from your template. Candidates accept or decline right from their dashboard."
            className="md:col-span-2 md:flex-row md:items-center"
          >
            <div className="w-full md:max-w-sm">
              <OfferMock />
            </div>
          </FeatureCard>
        </div>
      </section>

      {/* Audiences */}
      <section className="mx-auto max-w-[1120px] px-5 py-20">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="text-title-1">Made for both sides of the table.</h2>
        </Reveal>
        <div className="mt-14 grid gap-5 lg:grid-cols-2">
          <Audience
            id="companies"
            eyebrow="For companies"
            title="Hire with evidence, not hunches."
            icon={<Building2 />}
            tint="bg-[#2997ff]/25"
            points={[
              "Design your own rounds, questions and cutoffs",
              "One ranked view of every candidate, every round",
              "Invite your team as recruiters and interviewers",
              "Verified company profile candidates can trust",
            ]}
            cta="Start hiring"
            to="/register?role=hr"
          />
          <Audience
            id="candidates"
            eyebrow="For job seekers"
            title="One profile. Every step, in plain sight."
            icon={<UserRound />}
            tint="bg-[#30d158]/25"
            points={[
              "Apply in minutes with a reusable profile",
              "Know exactly which round is next, and when",
              "Take tests from your laptop, fairly proctored",
              "Accept offers right from your dashboard",
            ]}
            cta="Find a job"
            to="/register?role=candidate"
          />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 bg-surface">
        <div className="mx-auto max-w-[1120px] px-5 py-24">
          <Reveal className="max-w-2xl">
            <h2 className="text-title-1">How it works</h2>
            <p className="mt-4 text-[19px] text-ink-2">From the first post to a signed offer in four steps.</p>
          </Reveal>
          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <ShieldCheck />,
                title: "Get verified",
                body: "Companies sign up with their official email. We verify them before any job goes live.",
              },
              {
                icon: <ListChecks />,
                title: "Design the process",
                body: "Write the job, build the application form and line up rounds — each with its own questions and cutoff.",
              },
              {
                icon: <Brain />,
                title: "Assess round by round",
                body: "Candidates take each round here. You preview the cutoff, adjust it, and move the best forward.",
              },
              {
                icon: <FileSignature />,
                title: "Decide and offer",
                body: "Interview the finalists, select, and send a PDF offer that candidates accept online.",
              },
            ].map((step, i) => (
              <Reveal key={step.title} delay={i * 0.08}>
                <div className="flex items-center gap-3">
                  <span className="text-[13px] font-semibold tabular-nums text-ink-3">0{i + 1}</span>
                  <span className="h-px flex-1 bg-hairline" />
                </div>
                <span className="mt-6 grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent [&>svg]:size-5">
                  {step.icon}
                </span>
                <h3 className="mt-4 text-title-3">{step.title}</h3>
                <p className="mt-2 text-[15px] text-ink-2">{step.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-[1120px] px-5 py-24">
        <Reveal className="relative overflow-hidden rounded-[36px] bg-[#1d1d1f] px-8 py-20 text-center text-white dark:bg-surface">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[720px] -translate-x-1/2 rounded-full bg-[conic-gradient(from_90deg,#2997ff66,#bf5af266,#ff375f44,#2997ff66)] blur-3xl"
          />
          <h2 className="relative text-[clamp(2rem,4.5vw,3.5rem)] font-semibold leading-[1.08] tracking-[-0.03em]">
            Your next great hire
            <br />
            is one round away.
          </h2>
          <p className="relative mx-auto mt-5 max-w-xl text-[17px] text-white/70">
            Set up your company in minutes. Publish as soon as you're verified.
          </p>
          <div className="relative mt-10 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/register?role=hr" size="lg">
              Start hiring
            </ButtonLink>
            <ButtonLink to="/jobs" size="lg" variant="ghost" className="!text-white hover:!bg-white/10">
              Explore open roles
            </ButtonLink>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
