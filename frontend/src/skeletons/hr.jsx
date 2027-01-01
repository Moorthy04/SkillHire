import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AtSign,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns3,
  Eye,
  FileText,
  Info,
  LayoutTemplate,
  List,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Rocket,
  Save,
  Search,
  Settings2,
  Shuffle,
  UserPlus,
  UserX,
  Workflow,
} from "lucide-react";
import { Link, useMatches, useSearchParams } from "react-router";

import { PROCTORING } from "@/components/hr-jobs/proctoring";
import {
  Breadcrumbs,
  CUTOFF_LABEL,
  JOB_STEPS,
  JobStatusBadge,
  RoundStatusBadge,
  SectionTitle,
  Stepper,
} from "@/components/hr-jobs/shared";
import { ActivityFeedSkeleton } from "@/components/hr/ActivityFeed";
import { AgendaSkeleton } from "@/components/hr/Agenda";
import { Briefing, NumbersSkeleton } from "@/components/hr/Briefing";
import { LetterSheet, PLACEHOLDER_LABEL } from "@/components/hr/LetterSheet";
import { COLUMN_TONES, DOT, SOFT } from "@/components/hr/tones";
import { CardHead, SectionHeading, TextLink } from "@/components/layout/Masthead";
import {
  ButtonLink,
  Card,
  CardHeader,
  FieldShell,
  PageHeader,
  Skeleton,
  SkeletonCircle,
  Tabs,
  buttonClass,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { APPLICATION_STATUS, EMPLOYMENT, ROUND_TYPE, WORK_MODE, roundTypeIfNew } from "@/lib/format";

/*
 * Every HR page in outline, drawn in the page's own shape: its header, controls and columns, with what's still
 * loading shimmering. The route shows these while a page's code loads, and the pages show the same pieces while
 * their data loads, so the wait is one shape. They draw before the person is known (inside the shell), so they
 * never ask for the user, and they read the query cache to pick the right variant when something's already known.
 */

const LOADING = { role: "status", "aria-label": "Loading" };

/* ------------------------------------------------------------------ pieces */

/* The open route's params. A skeleton can draw in the shell, above the page's own route. */
function useRouteParams() {
  return useMatches().at(-1)?.params ?? {};
}

function Bar({ className, style }) {
  return <Skeleton className={clsx("!rounded-full", className)} style={style} />;
}

/** One line of text at its font size: the line's full height, with a bar where the words go. */
function Line({ text = "text-[15px]", className }) {
  return (
    <div className={clsx("flex h-[1.47em] items-center", text)}>
      <Skeleton className={clsx("h-[0.8em] max-w-full !rounded-full", className)} />
    </div>
  );
}

const crumb = (width) => <Skeleton className={clsx("inline-block h-3 !rounded-full align-middle", width)} />;

/** A page title still on its way, as tall as the title's line. */
function TitleBar({ className }) {
  return <Skeleton className={clsx("h-[clamp(1.925rem,3.3vw,2.75rem)] !rounded-xl", className)} />;
}

/** A button as it will stand, drawn but not pressable. */
function ButtonShape({ variant = "secondary", size = "md", icon, iconRight, className, children }) {
  return (
    <span aria-hidden className={buttonClass(variant, size, className)}>
      {icon}
      {children}
      {iconRight}
    </span>
  );
}

/** A segmented control at rest: the same pill and labels, one option selected. `count` reserves a tally. */
function SegmentedShape({ options, active = 0, size = "md", fill, className }) {
  return (
    <div
      aria-hidden
      className={clsx(
        "inline-flex max-w-full rounded-[10px] bg-fill p-[3px] max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {options.map((option, i) => (
        <span
          key={i}
          className={clsx(
            "flex shrink-0 items-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap",
            size === "sm" ? "h-7 px-3 text-[13px]" : "h-8 px-4 text-[14px]",
            fill && "flex-1 justify-center",
            i === active
              ? "bg-surface text-ink shadow-[0_3px_8px_rgb(0_0_0/0.12),0_3px_1px_rgb(0_0_0/0.04)] dark:bg-elevated"
              : "text-ink-2",
          )}
        >
          {option.label ?? option}
          {option.count && <Skeleton className="h-3 w-4 !rounded-full" />}
        </span>
      ))}
    </div>
  );
}

/** A toolbar search pill with its placeholder, or the search already in the address. */
function SearchShape({ placeholder, value, className }) {
  return (
    <div aria-hidden className={clsx("relative flex h-9 items-center rounded-full bg-fill", className)}>
      <Search className="absolute left-3 size-4 text-ink-3" strokeWidth={2.25} />
      <span className={clsx("truncate pr-8 pl-9 text-[14px]", value ? "text-ink" : "text-ink-3")}>
        {value || placeholder}
      </span>
    </div>
  );
}

/** A filter menu's button, showing the choice it will open on. */
function FilterShape({ active, children }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "flex h-9 max-w-64 items-center gap-1 rounded-full pr-2.5 pl-3.5 text-[14px] font-medium",
        active ? "bg-ink text-canvas" : "bg-fill text-ink",
      )}
    >
      <span className="truncate">{children}</span>
      <ChevronDown className="size-4 shrink-0 opacity-70" />
    </span>
  );
}

/** A labelled switch, its label and description real and the switch itself shimmering. */
function SwitchShape({ label, description, className }) {
  return (
    <div aria-hidden className={clsx("flex items-center justify-between gap-4", className)}>
      <div className="min-w-0">
        <span className="block text-[15px]">{label}</span>
        {description && <span className="block text-[13px] text-ink-2">{description}</span>}
      </div>
      <Skeleton className="h-[31px] w-[51px] shrink-0 !rounded-full" />
    </div>
  );
}

/**
 * A real outlined field with its real label and hint, and a shimmer (or the value it's known to open with) where
 * the value will be. `empty` is a blank field, label resting inside it. `rows` makes it a textarea of that height.
 */
function Field({ label = "", width = "w-32", value, empty, rows = 0, lines, hint, select, required, dense, className }) {
  const filled = lines ?? Math.min(rows, 3);
  return (
    <FieldShell
      label={label}
      floated={!empty && !!label}
      multiline={rows > 0}
      hint={hint}
      required={required}
      dense={dense}
      className={className}
    >
      {rows > 0 ? (
        <div className="w-full px-4 pt-4 pb-3">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex h-6 items-center">
              {!empty && i < filled && (
                <Bar className={clsx("h-3.5", i === filled - 1 && filled > 1 ? "w-2/3" : "w-full")} />
              )}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="min-w-0 flex-1 truncate px-4 text-[16px] text-ink">
            {value ?? (!empty && <Bar className={clsx("h-3.5", width)} />)}
          </div>
          {select && <ChevronDown className="mr-2 size-[18px] shrink-0 text-ink-3" />}
        </>
      )}
    </FieldShell>
  );
}

/** Lines of a paragraph at a size, the last one shorter. */
function Paragraph({ lines, text = "text-[13px]", leading = "h-5", className }) {
  return (
    <div className={className}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={clsx("flex items-center", leading, text)}>
          <Bar className={clsx("h-[0.8em]", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")} />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ cache */

/* A job the app already holds, from its own page or a jobs list: enough for its title, status and rounds. */
function findJob(qc, id) {
  if (!id) return null;
  const own = qc.getQueryData(["hr", "job", id]);
  if (own) return own;
  for (const [, list] of qc.getQueriesData({ queryKey: ["hr", "jobs"] })) {
    const job = list?.results?.find((j) => j.id === id);
    if (job) return job;
  }
  return null;
}

function useCachedJob(id) {
  return findJob(useQueryClient(), id);
}

const ROUND_SHAPES = "skillhire:round-shapes";
const ROUND_FIELDS = ["id", "job", "order", "title", "round_type", "status", "schedule_mode", "cutoff_type"];

function readRoundShapes() {
  try {
    return JSON.parse(localStorage.getItem(ROUND_SHAPES)) ?? {};
  } catch {
    return {};
  }
}

/**
 * The round pages keep what each round last was (its type, status and title), so opening one straight from a link
 * or after a reload draws the right page before anything has loaded. Only the last few dozen are kept.
 */
export function rememberRound(round) {
  if (!round?.id) return;
  const shapes = readRoundShapes();
  // The results page gets a slimmer round than the editor: keep what it doesn't carry.
  const known = Object.fromEntries(ROUND_FIELDS.filter((f) => round[f] !== undefined).map((f) => [f, round[f]]));
  const merged = { ...shapes[round.id], ...known };
  delete shapes[round.id];
  shapes[round.id] = merged;
  const ids = Object.keys(shapes);
  for (const stale of ids.slice(0, Math.max(0, ids.length - 40))) delete shapes[stale];
  try {
    localStorage.setItem(ROUND_SHAPES, JSON.stringify(shapes));
  } catch {
    // Private windows can refuse storage; the placeholder just falls back to its defaults.
  }
}

/* A round the app already holds: its own page, its results, or a job's list of rounds. With its job's id. Failing
 * those, what the round was the last time it was opened here. */
function findRound(qc, id) {
  if (!id) return null;
  const own = qc.getQueryData(["hr", "round", id]);
  if (own) return own;
  const hit = (list) => list?.find?.((r) => r.id === id);
  for (const [, data] of qc.getQueriesData({ queryKey: ["hr", "ranking", id] })) {
    if (data?.round) return data.round;
  }
  for (const [key, rounds] of qc.getQueriesData({ queryKey: ["hr", "rounds"] })) {
    const round = hit(rounds);
    if (round) return { job: key[2], ...round };
  }
  for (const [, job] of qc.getQueriesData({ queryKey: ["hr", "job"] })) {
    const round = hit(job?.rounds);
    if (round) return { job: job.id, ...round };
  }
  for (const [, list] of qc.getQueriesData({ queryKey: ["hr", "jobs"] })) {
    for (const job of list?.results ?? []) {
      const round = hit(job.rounds);
      if (round) return { job: job.id, ...round };
    }
  }
  return readRoundShapes()[id] ?? null;
}

const byOrder = (rounds) => (rounds ? [...rounds].sort((a, b) => a.order - b.order) : undefined);

/* ------------------------------------------------------------------ dashboard */

/** The dashboard: the greeting with its sentence shimmering, the five numbers, then everything under them. */
export function DashboardSkeleton() {
  const { user } = useAuth();
  return (
    <div {...LOADING} className="space-y-16 pt-2 sm:space-y-20">
      <div className="space-y-10 sm:space-y-12">
        <Briefing name={user?.first_name} loading />
        <NumbersSkeleton />
      </div>
      <DashboardBodySkeleton />
    </div>
  );
}

/** The dashboard below the greeting, in outline: the shelf of things waiting, the job cards and the two lists. */
export function DashboardBodySkeleton() {
  return (
    <div {...LOADING} className="space-y-16 sm:space-y-20">
      <section>
        <div className="flex items-end justify-between gap-x-6 gap-y-3 max-sm:flex-wrap">
          <h2 className="text-section min-w-0 text-balance">
            <span>Needs you.</span>{" "}
            <Skeleton className="inline-block h-[0.7em] w-[min(12em,60%)] align-[-0.02em] !rounded-full" />
          </h2>
        </div>
        <div className="-mx-4 mt-6 flex gap-4 overflow-hidden px-4 pt-1 pb-8 sm:-mx-8 sm:gap-5 sm:px-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card flex h-[372px] w-[296px] shrink-0 flex-col !rounded-[28px] p-7 sm:w-[316px]">
              <Skeleton className="size-12 !rounded-[14px]" />
              <div className="mt-6 flex h-4 items-center">
                <Bar className="h-3 w-24" />
              </div>
              <Skeleton className="mt-2 h-6 w-[85%] !rounded-lg" />
              <Skeleton className="mt-2 h-6 w-1/2 !rounded-lg" />
              <Skeleton className="mt-3 h-3.5 w-2/3 !rounded-full" />
              <div className="mt-auto flex items-end justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <SkeletonCircle size={28} />
                    <Bar className="h-3.5 w-24" />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <SkeletonCircle size={28} />
                    <Bar className="h-3.5 w-28" />
                  </div>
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

/* ------------------------------------------------------------------ jobs */

/** The jobs page: its title and New job button, then the Live list in outline. */
export function JobsSkeleton() {
  return (
    <div {...LOADING}>
      <PageHeader
        title="Jobs"
        actions={
          <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
            New job
          </ButtonLink>
        }
      />
      <JobsListSkeleton />
    </div>
  );
}

/** The Live list before it arrives: the group heading, then rows with the same lanes as a real job row. */
export function JobsListSkeleton() {
  const rows = [
    ["w-56", "w-72", "w-24"],
    ["w-44", "w-64", "w-20"],
    ["w-60", "w-80", "w-28"],
    ["w-48", "w-60", "w-24"],
  ];
  return (
    <section {...LOADING}>
      <h2 className="mb-3 flex items-baseline gap-2 px-1 text-title-3">
        Live
        <Skeleton className="h-3.5 w-3 self-center !rounded-full" />
      </h2>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-hairline">
          {rows.map(([title, meta, stage], i) => (
            <li key={i} className="flex items-center gap-3 py-4 pr-3 pl-5 sm:gap-5 sm:px-6">
              <div className="min-w-0 flex-1 py-[3px]">
                <Skeleton className={clsx("h-4 max-w-full !rounded-full", title)} />
                <Skeleton className={clsx("mt-[9px] h-3 max-w-full !rounded-full", meta)} />
              </div>
              <div className="hidden w-52 shrink-0 md:block">
                <div className="flex items-center gap-1">
                  {[0, 1, 2].map((r) => (
                    <Skeleton key={r} className="h-[5px] flex-1 !rounded-full" />
                  ))}
                </div>
                <div className="mt-1.5 flex h-[18px] items-center gap-1.5">
                  <Skeleton className="size-[18px] !rounded-md" />
                  <Skeleton className={clsx("h-3 !rounded-full", stage)} />
                </div>
              </div>
              <div className="flex w-16 shrink-0 flex-col items-end sm:w-20">
                <Skeleton className="h-5 w-6 !rounded-md" />
                <Skeleton className="mt-1.5 h-2.5 w-14 !rounded-full" />
              </div>
              <div className="hidden w-36 shrink-0 xl:block">
                <Skeleton className="h-3 w-20 !rounded-full" />
              </div>
              <div className="flex shrink-0 items-center">
                <SkeletonCircle size={32} className="opacity-60" />
                <ChevronRight className="ml-1 size-4 text-ink-3 opacity-50 max-sm:hidden" />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/* ------------------------------------------------------------------ job editor */

/**
 * The job editor on the step in the address: the breadcrumbs, the title and its buttons, the step bar, that step's
 * card and the Back and Continue bar. A new job has nothing to load, so it opens on the blank form.
 */
export function JobEditorSkeleton() {
  const { id } = useRouteParams();
  const jobId = id ? Number(id) : undefined;
  const [params] = useSearchParams();
  const step = Math.min(JOB_STEPS.length - 1, Math.max(0, Number(params.get("step") ?? 0)));
  const job = useCachedJob(jobId);
  const status = job?.status;
  const fresh = !jobId;
  const title = fresh ? "Create a job" : job?.title;
  const rounds = byOrder(job?.rounds);

  return (
    <div {...LOADING} className="mx-auto max-w-4xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          ...(jobId
            ? [{ label: job?.title ?? crumb("w-28"), to: status && status !== "draft" ? `/hr/jobs/${jobId}` : undefined }]
            : []),
          { label: jobId ? "Edit" : "New job" },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          {title ? <h1 className="text-title-1">{title}</h1> : <TitleBar className="w-[min(20rem,80%)]" />}
          <div className="mt-2 flex items-center gap-2 text-[14px] text-ink-2">
            {fresh ? (
              <span>Nothing is published until you say so.</span>
            ) : status ? (
              <JobStatusBadge status={status} />
            ) : (
              <Bar className="h-6 w-16" />
            )}
            {status === "published" && <span>Edits apply straight away.</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {status && status !== "draft" && <ButtonShape icon={<Eye className="size-4" />}>Pipeline</ButtonShape>}
          {step <= 2 && <ButtonShape icon={<Save className="size-4" />}>Save draft</ButtonShape>}
        </div>
      </div>

      <Stepper steps={JOB_STEPS} current={step} onSelect={() => {}} reachable={(i) => i <= 2 || !!jobId} />

      <div className="mt-6">
        {step === 0 && <BasicsShape fresh={fresh} />}
        {step === 1 && <RequirementsShape fresh={fresh} />}
        {step === 2 && <FormShape fresh={fresh} />}
        {step === 3 && jobId && (
          <div className="pt-2">
            <SectionTitle title="Rounds" />
            <RoundPlanSkeleton count={rounds?.length} locked={rounds?.some((r) => r.status !== "draft")} />
          </div>
        )}
        {step === 4 && jobId && <ReviewShape rounds={rounds} />}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        {step > 0 ? (
          <ButtonShape variant="ghost" icon={<ArrowLeft className="size-4" />}>
            Back
          </ButtonShape>
        ) : (
          <span />
        )}
        {step < JOB_STEPS.length - 1 ? (
          <ButtonShape variant="primary" iconRight={<ArrowRight className="size-4" />}>
            {step <= 2 ? "Save and continue" : "Continue"}
          </ButtonShape>
        ) : status === "published" ? (
          <ButtonShape variant="primary" iconRight={<ArrowRight className="size-4" />}>
            Go to pipeline
          </ButtonShape>
        ) : (
          <ButtonShape variant="primary" size="lg" icon={<Rocket className="size-4" />}>
            {status === "closed" ? "Reopen job" : "Publish job"}
          </ButtonShape>
        )}
      </div>
    </div>
  );
}

function BasicsShape({ fresh }) {
  return (
    <Card className="p-6 sm:p-8">
      <SectionTitle title="The role" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Job title" required empty={fresh} width="w-56" className="sm:col-span-2" />
        <Field label="Team or department" empty={fresh} width="w-28" />
        <Field label="Location" empty={fresh} width="w-24" hint="City, or “Anywhere in India”" />
        <Field label="Employment type" select value={fresh ? EMPLOYMENT.full_time : undefined} width="w-24" />
        <Field label="Work mode" select value={fresh ? WORK_MODE.onsite : undefined} width="w-20" />
        <Field label="Application deadline" required width="w-36" className="sm:col-span-2" />
        <Field
          label="Description"
          required
          empty={fresh}
          rows={6}
          className="sm:col-span-2"
          hint="What the team does, what the role involves and what success looks like."
        />
        <Field
          label="Responsibilities"
          empty={fresh}
          rows={4}
          className="sm:col-span-2"
          hint="One per line works well."
        />
        <FieldShell label="Skills" floated={!fresh} multiline hint="Press Enter after each skill" className="sm:col-span-2">
          <div className="flex min-h-14 w-full flex-wrap items-center gap-1.5 px-3 py-3">
            {!fresh && [64, 80, 56, 72].map((w) => <Bar key={w} className="h-7" style={{ width: w }} />)}
          </div>
        </FieldShell>
      </div>
    </Card>
  );
}

function RequirementsShape({ fresh }) {
  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-8">
        <SectionTitle title="Compensation" subtitle="Roles that show pay get noticeably more applications." />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Minimum salary" empty={fresh} width="w-20" />
          <Field label="Maximum salary" empty={fresh} width="w-20" />
          <Field label="Currency" select value={fresh ? "INR" : undefined} width="w-10" />
          <Field label="Paid" select value={fresh ? "Per year (CTC)" : undefined} width="w-28" />
          <SwitchShape
            className="sm:col-span-2"
            label="Show salary to candidates"
            description="Turn off to keep the range private. You still set the exact figure on the offer letter."
          />
        </div>
      </Card>
      <Card className="p-6 sm:p-8">
        <SectionTitle title="Experience & openings" />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Minimum years" value={fresh ? "0" : undefined} width="w-6" hint="0 for freshers" />
          <Field label="Maximum years" empty={fresh} width="w-6" hint="Empty for no limit" />
          <Field label="Openings" value={fresh ? "1" : undefined} width="w-6" />
        </div>
      </Card>
    </div>
  );
}

function FormShape({ fresh }) {
  return (
    <Card className="p-6 sm:p-8">
      <SectionTitle title="Application form" subtitle="Questions candidates answer when they apply. Drag to reorder." />
      <div className="mb-4 rounded-2xl bg-fill/60 p-4 text-[14px] text-ink-2">
        Every application already includes the candidate's profile, resume and GitHub link. Add only what's specific to
        this role.
      </div>
      {fresh ? (
        <div className="rounded-2xl border border-dashed border-field/50 px-6 py-10 text-center">
          <p className="text-headline">No extra questions</p>
          <p className="mt-1 text-[14px] text-ink-2">
            Candidates will apply with their profile alone. Add a question or start from a suggestion.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {[
            ["w-48", "w-28"],
            ["w-36", "w-24"],
          ].map(([name, kind], i) => (
            <div key={i} className="flex items-center gap-2 rounded-2xl border border-hairline bg-surface px-3 py-2.5">
              <span className="size-8 shrink-0" />
              <Skeleton className="size-8 shrink-0 !rounded-lg" />
              <div className="min-w-0 flex-1">
                <Line className={name} />
                <Line text="text-[12px]" className={kind} />
              </div>
              <SkeletonCircle size={32} className="opacity-60" />
              <SkeletonCircle size={32} className="opacity-60" />
            </div>
          ))}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <ButtonShape icon={<Plus className="size-4" />}>Add question</ButtonShape>
        {["w-32", "w-28", "w-36", "w-24"].map((w) => (
          <Bar key={w} className={clsx("h-8", w)} />
        ))}
      </div>
    </Card>
  );
}

function ReviewCardShape({ title, children }) {
  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-[13px] font-semibold tracking-[0.04em] text-ink-3 uppercase">{title}</span>
        <span className="text-[14px] font-medium text-accent">Edit</span>
      </div>
      {children}
    </Card>
  );
}

function ReviewShape({ rounds }) {
  const { user } = useAuth();
  return (
    <div className="space-y-5">
      {user && user.company?.status !== "verified" && (
        <div className="rounded-2xl bg-warning-soft p-4 text-[14px] text-warning">
          Your company is still being verified. You can finish everything now and publish as soon as it's approved.
        </div>
      )}
      {user && !user.is_email_verified && (
        <div className="rounded-2xl bg-accent-soft p-4 text-[14px] text-accent">
          Confirm your email address to publish jobs.
        </div>
      )}
      <ReviewCardShape title="The role">
        <div className="flex h-7 items-center">
          <Skeleton className="h-5 w-64 max-w-full !rounded-lg" />
        </div>
        <Line className="mt-1 w-80" />
        <Paragraph lines={4} text="text-[15px]" leading="h-[22px]" className="mt-4" />
        <div className="mt-4 flex flex-wrap gap-1.5">
          {[56, 72, 48, 64].map((w) => (
            <Bar key={w} className="h-6" style={{ width: w }} />
          ))}
        </div>
        <Line text="text-[13px]" className="mt-4 w-52" />
      </ReviewCardShape>
      <ReviewCardShape title="Pay & requirements">
        <div className="grid gap-4 sm:grid-cols-3">
          {["Salary", "Experience", "Openings"].map((label) => (
            <div key={label}>
              <div className="text-[13px] text-ink-2">{label}</div>
              <Line className="mt-0.5 w-28" />
            </div>
          ))}
        </div>
      </ReviewCardShape>
      <ReviewCardShape title="Application form">
        <div className="space-y-1.5">
          <Line className="w-48" />
          <Line className="w-40" />
        </div>
      </ReviewCardShape>
      <ReviewCardShape title="Rounds">
        <ol className="space-y-3">
          {(rounds?.length ? rounds : [0, 1, 2]).map((_, i) => (
            <li key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 shrink-0 !rounded-[28%]" />
              <div className="min-w-0 flex-1">
                <Line className={i % 2 ? "w-40" : "w-32"} />
                <Line text="text-[13px]" className="w-52" />
              </div>
            </li>
          ))}
        </ol>
      </ReviewCardShape>
    </div>
  );
}

/** The round plan in outline: the note above it, numbered handles on the rail, a card per round, then Add round. */
export function RoundPlanSkeleton({ count = 3, locked = false }) {
  if (count === 0) {
    return (
      <div {...LOADING} className="rounded-card border border-dashed border-field/50 px-6 py-12 text-center">
        <div className="mx-auto flex w-fit -space-x-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton
              key={i}
              className={clsx("size-11 !rounded-[28%] ring-4 ring-canvas", i === 1 && "relative z-[1] -translate-y-1.5")}
            />
          ))}
        </div>
        <p className="mt-5 text-headline">Plan your rounds</p>
        <p className="mx-auto mt-1 max-w-sm text-[14px] text-ink-2">
          Name each round and choose how it runs: an online test, an interview or a live practical.
        </p>
        <ButtonShape variant="primary" icon={<Plus className="size-4" />} className="mt-5">
          Add the first round
        </ButtonShape>
      </div>
    );
  }
  const widths = [
    ["w-32", "w-56"],
    ["w-44", "w-48"],
    ["w-40", "w-52"],
  ];
  return (
    <div {...LOADING}>
      <div className="mb-4 flex h-5 items-center px-1">
        <Skeleton className="h-3.5 w-[min(34rem,90%)] !rounded-full" />
      </div>
      <div className="relative">
        <span
          aria-hidden
          className="absolute top-8 bottom-8 left-[19px] w-px bg-gradient-to-b from-hairline via-hairline to-transparent sm:left-[23px]"
        />
        <ul className="relative space-y-3">
          {Array.from({ length: count }, (_, i) => {
            const [title, meta] = widths[i % widths.length];
            return (
              <li key={i} className="relative flex items-center gap-3 sm:gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-[15px] font-semibold text-ink-3 tabular-nums shadow-card sm:size-12 sm:text-[17px]">
                  {i + 1}
                </span>
                <div className="flex min-w-0 flex-1 items-center gap-3 rounded-card bg-surface p-3 pr-3 shadow-card sm:gap-4 sm:p-4 sm:pr-4">
                  <Skeleton className="size-11 shrink-0 !rounded-[28%] max-sm:hidden" />
                  <div className="min-w-0 flex-1">
                    <div className="flex h-6 items-center">
                      <Skeleton className={clsx("h-4 max-w-full !rounded-full", title)} />
                    </div>
                    <div className="mt-0.5 flex h-5 items-center">
                      <Skeleton className={clsx("h-3 max-w-full !rounded-full", meta)} />
                    </div>
                  </div>
                  <Skeleton className="h-9 w-[76px] shrink-0 !rounded-full max-sm:hidden" />
                  <Skeleton className="size-8 shrink-0 !rounded-full" />
                </div>
              </li>
            );
          })}
        </ul>
        {!locked && (
          <div className="relative mt-3 flex w-full items-center gap-3 rounded-card py-2 pr-4 sm:gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-field/70 bg-canvas text-ink-2 sm:size-12">
              <Plus className="size-5" />
            </span>
            <span className="text-[15px] font-medium text-ink-2">Add round</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ job pipeline */

const VIEW_KEY = "skillhire.pipeline.view";

function ViewLabel({ icon, text }) {
  return (
    <span className="flex items-center gap-1.5 [&>svg]:size-4">
      {icon}
      {text}
    </span>
  );
}

const VIEWS = [
  { label: <ViewLabel icon={<Columns3 />} text="Board" /> },
  { label: <ViewLabel icon={<List />} text="List" /> },
];

/**
 * The job page before it arrives: the breadcrumbs, the title with its facts and buttons, the round rail and the
 * candidates in the view you last picked. A job already in the cache gives its title, status and rounds.
 */
export function JobPipelineSkeleton() {
  const { id } = useRouteParams();
  const job = useCachedJob(Number(id));
  const rounds = byOrder(job?.rounds);
  const status = job?.status;
  const view = localStorage.getItem(VIEW_KEY) ?? "board";
  return (
    <div {...LOADING}>
      <Breadcrumbs items={[{ label: "Jobs", to: "/hr/jobs" }, { label: job?.title ?? crumb("w-32") }]} />
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          {job ? <h1 className="text-title-1 text-balance">{job.title}</h1> : <TitleBar className="w-[min(24rem,85%)]" />}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
            {status ? <JobStatusBadge status={status} /> : <Bar className="h-6 w-14" />}
            <Line className="w-24" />
            <Line className="w-20 max-sm:hidden" />
            <Line className="w-16 max-sm:hidden" />
            <Line className="w-28" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status && status !== "published" ? (
            <>
              <ButtonShape icon={<Pencil className="size-4" />}>Edit</ButtonShape>
              <ButtonShape variant="primary" icon={<Rocket className="size-4" />}>
                {status === "closed" ? "Reopen" : "Publish"}
              </ButtonShape>
            </>
          ) : (
            <>
              {status ? (
                <ButtonShape variant="ghost" iconRight={<ArrowUpRight className="size-4" />} className="max-sm:!hidden">
                  View posting
                </ButtonShape>
              ) : (
                <Bar className="h-10 w-[150px] max-sm:hidden" />
              )}
              <ButtonShape icon={<Pencil className="size-4" />}>Edit</ButtonShape>
              <Bar className="size-10" />
            </>
          )}
        </div>
      </div>

      {status === "draft" && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-card bg-fill/70 p-4 pl-5">
          <Lock className="size-5 shrink-0 text-ink-2" />
          <p className="min-w-0 flex-1 text-[15px]">
            <b className="font-semibold">Draft.</b> <span className="text-ink-2">Publish to start taking applications.</span>
          </p>
          <ButtonShape size="sm">Review</ButtonShape>
        </div>
      )}

      <RailSkeleton rounds={rounds} />

      <section>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h2 className="text-title-2 mr-auto">
            Candidates{" "}
            {job ? (
              <span className="text-ink-3 tabular-nums">{job.applicant_count}</span>
            ) : (
              <Skeleton className="inline-block h-5 w-7 align-[-0.1em] !rounded-md" />
            )}
          </h2>
          <SearchShape placeholder="Search candidates" className="w-full sm:w-64" />
          <SegmentedShape options={VIEWS} active={view === "list" ? 1 : 0} />
        </div>
        {view === "list" ? (
          <>
            <PipelineFiltersSkeleton />
            <Card className="overflow-hidden">
              <PipelineListSkeleton rounds={rounds?.length} />
            </Card>
          </>
        ) : (
          <BoardSkeleton rounds={rounds} />
        )}
      </section>
    </div>
  );
}

/** The list view's status filter before its counts are in. */
export function PipelineFiltersSkeleton() {
  return (
    <SegmentedShape
      size="sm"
      className="mb-4 max-w-full overflow-x-auto"
      options={[
        { label: "All", count: true },
        { label: "Applied", count: true },
        { label: "In rounds", count: true },
        { label: "Final review", count: true },
        { label: "Decided" },
        { label: "Not qualified", count: true },
      ]}
    />
  );
}

/**
 * The round rail's shape: a node and track per round, then the round's name and where it stands. Known rounds
 * show their names; with none known, three rounds shimmer.
 */
export function RailSkeleton({ rounds }) {
  if (rounds && rounds.length === 0) {
    return (
      <Card aria-hidden className="mb-12 flex flex-wrap items-center gap-4 p-5">
        <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Plus className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-headline">No rounds yet</div>
          <div className="text-[14px] text-ink-2">Add the tests and interviews candidates go through.</div>
        </div>
        <ButtonShape variant="primary" size="sm">
          Add rounds
        </ButtonShape>
      </Card>
    );
  }
  const list = rounds ?? [null, null, null];
  return (
    <Card aria-hidden className="mb-12 overflow-hidden p-0">
      <div
        className="grid px-6 pt-6 pb-5"
        style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))`, minWidth: list.length * 196 + 48 }}
      >
        {list.map((round, i) => (
          <div key={round?.id ?? i} className="flex min-w-0 flex-col pr-6">
            <div className="mb-4 flex items-center">
              <SkeletonCircle size={32} />
              {i < list.length - 1 && <Skeleton className="-mr-6 ml-3 h-[2px] flex-1 !rounded-full" />}
            </div>
            {round ? (
              <>
                <div className="text-[16px] leading-[1.25] font-semibold tracking-[-0.01em]">
                  <span className="line-clamp-2 text-pretty">{round.title}</span>
                </div>
                {roundTypeIfNew(round) && <div className="mt-0.5 text-[13px] text-ink-2">{roundTypeIfNew(round)}</div>}
              </>
            ) : (
              <>
                <div className="flex h-5 items-center">
                  <Bar className="h-4 w-3/4" />
                </div>
                {/* Most steps name their format under the title. */}
                <Line text="text-[13px]" className="mt-0.5 w-20" />
              </>
            )}
            <div className="mt-3 min-h-[44px]">
              {round?.status === "open" && <Bar className="mb-1.5 h-1 w-full max-w-[160px]" />}
              <Line text="text-[13px]" className="w-24" />
              {round && round.status !== "draft" && <Line text="text-[13px]" className="w-16" />}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Cards thin out left to right, the way candidates do. */
const BOARD_CARDS = [3, 2, 1];

/**
 * Board columns as they'll stand: Applied, a column per round, Decision and Not through, as on the real board.
 * Known rounds show their names; with none known, two rounds shimmer.
 */
export function BoardSkeleton({ rounds }) {
  const columns = [
    { title: "Applied", tone: "neutral" },
    ...(rounds ?? [null, null]).map((r, i) => ({ title: r?.title, tone: COLUMN_TONES[i % COLUMN_TONES.length] })),
    { title: "Decision", tone: "accent" },
    { title: "Not through", tone: "neutral", muted: true },
  ];
  return (
    <div aria-hidden className="-mx-4 overflow-hidden px-4 pb-4 sm:-mx-8 sm:px-8">
      <div className="flex min-w-max items-start gap-3">
        {columns.map((col, i) => {
          const cards = BOARD_CARDS[i] ?? 0;
          return (
            <div
              key={i}
              className={clsx("w-[272px] shrink-0 rounded-[22px] p-1.5", SOFT[col.tone], col.muted && "opacity-85")}
            >
              <div className="flex h-10 items-center gap-2 px-2.5">
                <span className={clsx("size-2 shrink-0 rounded-full", DOT[col.tone])} />
                {col.title ? (
                  <span className="truncate text-[14px] font-semibold">{col.title}</span>
                ) : (
                  <Bar className="h-3.5 w-28" />
                )}
                <span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-surface shadow-card dark:bg-elevated">
                  <Bar className="h-2.5 w-2.5" />
                </span>
              </div>
              <div className="space-y-1.5">
                {Array.from({ length: cards }, (_, c) => (
                  <div
                    key={c}
                    className="rounded-[16px] bg-surface p-3 shadow-[0_0_0_0.5px_rgb(0_0_0/0.05),0_2px_6px_rgb(0_0_0/0.05)] dark:bg-elevated"
                  >
                    <div className="flex items-center gap-2.5">
                      <SkeletonCircle size={30} />
                      <Bar className="h-3.5 flex-1" />
                      <Bar className="h-6 w-11" />
                    </div>
                    <div className="mt-2.5 flex h-5 items-center">
                      <Bar className="h-3 w-2/3" />
                    </div>
                  </div>
                ))}
                {cards === 0 && <div className="h-[88px] rounded-[16px] border border-dashed border-ink/10" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* Name, headline, stage and status widths per placeholder row. */
const LIST_ROWS = [
  ["w-28", "w-44", "w-24", "w-[84px]"],
  ["w-32", "w-36", "w-20", "w-[92px]"],
  ["w-24", "w-48", "w-28", "w-[76px]"],
  ["w-28", "w-40", "w-24", "w-[84px]"],
  ["w-36", "w-44", "w-20", "w-[100px]"],
  ["w-24", "w-36", "w-24", "w-[84px]"],
];

/** The pipeline's list view in outline: the real headings over rows in the same six cells. */
export function PipelineListSkeleton({ rounds = 3 }) {
  return (
    <div {...LOADING} className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[14px]">
        <thead className="text-[12px] font-medium text-ink-2">
          <tr className="border-b border-hairline">
            <th className="py-3 pr-3 pl-5 font-medium">Candidate</th>
            <th className="px-3 py-3 font-medium">Progress</th>
            <th className="w-24 px-3 py-3 text-right font-medium">Score</th>
            <th className="w-36 px-3 py-3 font-medium">Status</th>
            <th className="w-32 px-3 py-3 font-medium">Applied</th>
            <th className="w-10" />
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {LIST_ROWS.map(([name, line, stage, badge], i) => (
            <tr key={i}>
              <td className="py-3 pr-3 pl-5">
                <div className="flex items-center gap-3">
                  <SkeletonCircle size={36} />
                  <div className="min-w-0 flex-1">
                    <Line text="text-[14px]" className={name} />
                    <Line text="text-[13px]" className={line} />
                  </div>
                </div>
              </td>
              <td className="px-3 py-3">
                <span className="flex items-center gap-[3px]">
                  {Array.from({ length: rounds || 3 }, (_, r) => (
                    <Skeleton key={r} className="h-[5px] w-3.5 !rounded-full" />
                  ))}
                </span>
                <Line text="mt-1.5 text-[12.5px]" className={stage} />
              </td>
              <td className="px-3 py-3">
                <Bar className="ml-auto h-3.5 w-8" />
              </td>
              <td className="px-3 py-3">
                <Bar className={clsx("h-6", badge)} />
              </td>
              <td className="px-3 py-3">
                <Bar className="h-3 w-16" />
              </td>
              <td className="pr-4">
                <ArrowRight className="size-4 text-ink-3 opacity-40" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ round editor */

function SideSection({ title, children }) {
  return (
    <section className="border-t border-hairline px-6 py-5 first:border-t-0">
      <h2 className="mb-4 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** A setting with its icon, label and description, and the switch shimmering. */
function ToggleShape({ icon, label, description, className }) {
  return (
    <div className={clsx("flex items-center gap-3", className)}>
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-fill text-ink-2 [&>svg]:size-4">
        {icon}
      </span>
      <SwitchShape
        className="min-w-0 flex-1"
        label={<span className="text-[14px] font-medium">{label}</span>}
        description={description}
      />
    </div>
  );
}

/** A field's hint that depends on the value: two short lines where it will be. */
function HintShape() {
  return (
    <div className="mt-1.5 px-4">
      <div className="flex h-4 items-center">
        <Bar className="h-2.5 w-full" />
      </div>
      <div className="flex h-4 items-center">
        <Bar className="h-2.5 w-3/5" />
      </div>
    </div>
  );
}

/**
 * The round editor before it arrives: the breadcrumbs, the round's glyph and title, then the main column and the
 * settings beside it. A round already in the cache decides which: a test's questions and its four settings, or a
 * live round's scorecard, kit and brief and its two. Unknown, the shared parts shimmer.
 */
export function RoundEditorSkeleton() {
  const { id } = useRouteParams();
  const qc = useQueryClient();
  const round = findRound(qc, Number(id));
  const job = findJob(qc, round?.job);
  const type = round?.round_type;
  const test = type === "test";
  const live = !!type && !test;
  const status = round?.status;
  const locked = !!status && status !== "draft";
  const fixed = round?.schedule_mode === "fixed";

  return (
    <div {...LOADING} className="mx-auto max-w-6xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          { label: job?.title ?? crumb("w-28") },
          { label: round ? `Round ${round.order}` : crumb("w-14") },
        ]}
      />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Skeleton className="size-14 shrink-0 !rounded-[16px]" />
          <div className="min-w-0 flex-1">
            {round ? <h1 className="truncate text-title-1">{round.title}</h1> : <TitleBar className="w-[min(18rem,80%)]" />}
            <div className="mt-1 flex h-6 flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-2">
              {round ? (
                <span>
                  Round {round.order} · {ROUND_TYPE[type]}
                </span>
              ) : (
                <Bar className="h-3.5 w-28" />
              )}
              {status ? <RoundStatusBadge status={status} /> : <Bar className="h-6 w-20" />}
            </div>
          </div>
        </div>
        {locked && (
          <div className="flex items-center gap-3">
            <ButtonShape icon={<BarChart3 className="size-4" />}>Results</ButtonShape>
          </div>
        )}
      </div>

      {locked && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl bg-fill p-4 text-[14px] leading-5 text-ink-2">
          <Lock className="mt-0.5 size-4 shrink-0 text-ink" />
          <span>
            This round has started, so its rules and questions are locked to keep scoring fair. You can still extend
            the closing time{live ? " and edit the interview kit" : ""}.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          {live ? (
            <>
              <ScorecardShape locked={locked} />
              <Card className="p-6 sm:p-7">
                <h2 className="text-title-3">Interview kit</h2>
                <p className="mt-0.5 mb-5 text-[14px] text-ink-2">
                  Only your team sees this. It sits next to the scorecard in the interview room.
                </p>
                <Field
                  label="What to cover"
                  rows={5}
                  hint={
                    type === "live_practical"
                      ? "You write the task itself when you schedule sessions. It's revealed once the session starts."
                      : "Questions to ask, what a strong answer sounds like, and red flags."
                  }
                />
              </Card>
              <Card className="p-6 sm:p-7">
                <h2 className="mb-5 text-title-3">Brief for candidates</h2>
                <Field
                  label="What to prepare"
                  rows={3}
                  lines={2}
                  hint="Sent with the invitation. Mention tools to have open, or anything to bring."
                />
              </Card>
            </>
          ) : (
            <>
              <QuestionsShape known={test} locked={locked} />
              {test ? (
                <Card className="p-6 sm:p-7">
                  <h2 className="text-title-3">Instructions</h2>
                  <p className="mt-0.5 mb-5 text-[14px] text-ink-2">Candidates read these before the timer starts.</p>
                  <Field
                    label="Instructions for candidates"
                    rows={3}
                    lines={2}
                    hint="Say how it's marked, whether wrong answers cost marks, and anything to have ready."
                  />
                </Card>
              ) : (
                <Card className="p-6 sm:p-7">
                  <Skeleton className="h-6 w-28 !rounded-lg" />
                  <Skeleton className="mt-1.5 mb-5 h-3.5 w-64 max-w-full !rounded-full" />
                  <Skeleton className="h-[100px] !rounded-field" />
                </Card>
              )}
            </>
          )}
        </div>

        <aside className="min-w-0">
          <Card className="overflow-hidden p-0">
            <SideSection title="Round">
              <div className="space-y-4">
                <Field label="Name" width="w-32" />
                <div>
                  <Field label="Format" select width="w-28" value={type ? ROUND_TYPE[type] : undefined} />
                  <HintShape />
                </div>
                <Field
                  label={test ? "Time limit (minutes)" : live ? "Session length (minutes)" : ""}
                  width="w-8"
                />
              </div>
            </SideSection>
            <SideSection title="Who moves on">
              <div className="space-y-4">
                <Field label="Rule" select width="w-40" />
                <Field label={type ? cutoffLabel(round.cutoff_type) : ""} width="w-8" />
                <Paragraph lines={3} />
              </div>
            </SideSection>
            {test && (
              <SideSection title="When it runs">
                <div className="space-y-4">
                  <SegmentedShape
                    size="sm"
                    fill
                    className="w-full"
                    active={fixed ? 1 : 0}
                    options={["Submit by a deadline", "Fixed start"]}
                  />
                  <Field label={fixed ? "Starts at" : "Opens at"} width="w-36" />
                  <Field
                    label={fixed ? "Closes at" : "Submit by"}
                    width="w-36"
                    hint={locked ? "You can extend this while the round runs. Candidates are told." : undefined}
                  />
                  {fixed && <Field label="Late entry (minutes)" width="w-8" />}
                  <Paragraph lines={4} />
                </div>
              </SideSection>
            )}
            {test && (
              <SideSection title="Proctoring">
                <div className="space-y-3.5">
                  {PROCTORING.map((p) => (
                    <ToggleShape key={p.key} icon={p.icon} label={p.label} description={p.description} />
                  ))}
                  <ToggleShape
                    className="border-t border-hairline pt-3.5"
                    icon={<Shuffle />}
                    label="Shuffle questions"
                    description="Each candidate sees a different order."
                  />
                </div>
                <div className="mt-4 border-t border-hairline pt-4">
                  <Field label="Auto-submit" select width="w-44" />
                  <Paragraph lines={2} text="text-[12px]" leading="h-4" className="mt-2" />
                </div>
              </SideSection>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* A pass mark's label for the round's cutoff, or none while the cutoff isn't known. */
function cutoffLabel(type) {
  if (type === "score") return "Pass mark (%)";
  if (type === "top_n") return "Number of candidates";
  if (type === "percentile") return "Top percent (%)";
  return "";
}

/** A test's question list in outline. `known` says it is a test, so its headings and buttons are real. */
function QuestionsShape({ known, locked }) {
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {known ? <h2 className="text-title-3">Questions</h2> : <Skeleton className="h-6 w-28 !rounded-lg" />}
          <Line text="mt-0.5 text-[14px]" className="w-52" />
        </div>
        {!locked && (
          <div className="flex gap-2">
            <Bar className="h-8 w-[136px]" />
            <Bar className="h-8 w-[148px]" />
          </div>
        )}
      </div>
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-card bg-surface shadow-card">
            <div className="flex h-12 items-center gap-2 px-5 pt-4 sm:px-6">
              <Bar className="h-3 w-3" />
              <Bar className="h-[22px] w-24" />
              <Bar className="h-3 w-14" />
            </div>
            <div className="px-5 pt-2 pb-5 sm:px-6">
              <div className="space-y-2">
                <Bar className="h-4 w-full" />
                <Bar className={i ? "h-4 w-1/2" : "h-4 w-3/4"} />
              </div>
              <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
                {[0, 1, 2, 3].map((o) => (
                  <Skeleton key={o} className="h-9 !rounded-xl" />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      {!locked && (
        <div className="mt-3 rounded-card border border-dashed border-field/60 p-2">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {[0, 1, 2, 3].map((t) => (
              <Skeleton key={t} className="h-11 !rounded-[14px] opacity-70" />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** A live round's scorecard: three criteria with their marks, then the add row. */
function ScorecardShape({ locked }) {
  return (
    <Card className="p-6 sm:p-7">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-title-3">Scorecard</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">Interviewers score each criterion after the session.</p>
        </div>
        <Line text="text-[14px]" className="w-16" />
      </div>
      <ol className="space-y-2.5">
        {["w-32", "w-28", "w-36"].map((w, i) => (
          <li key={i} className="flex items-center gap-2 sm:gap-3">
            <span className="w-5 shrink-0 text-center text-[13px] font-semibold text-ink-3 tabular-nums">{i + 1}</span>
            <Field dense label="Criterion" width={w} className="min-w-0 flex-1" />
            <Field dense label="Out of" width="w-6" className="w-24 shrink-0" />
            <SkeletonCircle size={32} className="opacity-50" />
          </li>
        ))}
      </ol>
      {!locked && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 pl-7 sm:pl-8">
          <span className="mr-2 flex h-8 items-center gap-1.5 text-[14px] font-medium text-accent">
            <Plus className="size-4" /> Add criterion
          </span>
          {["w-32", "w-28", "w-[104px]", "w-24"].map((w) => (
            <Bar key={w} className={clsx("h-8", w)} />
          ))}
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ round results */

/* Rank, name, email and status widths per placeholder row. */
const RESULT_ROWS = [
  ["w-32", "w-40", "w-20"],
  ["w-28", "w-36", "w-24"],
  ["w-36", "w-44", "w-20"],
  ["w-24", "w-40", "w-[84px]"],
  ["w-32", "w-36", "w-20"],
];

/**
 * Results before they arrive: the breadcrumbs, header and buttons, the four numbers, the sessions for a live round,
 * the cutoff while the round is open (or the finalised note once it's done) and the ranking with its real headings.
 * A round already in the cache decides which; unknown, it's drawn as an open test.
 */
export function RoundResultsSkeleton() {
  const { id } = useRouteParams();
  const qc = useQueryClient();
  const round = findRound(qc, Number(id));
  const job = findJob(qc, round?.job);
  const type = round?.round_type;
  const live = type === "interview" || type === "live_practical";
  const status = round?.status ?? "open";
  const completed = status === "completed";
  const stats = [
    "In this round",
    type ? (live ? "Scored" : "Submitted") : null,
    "Average",
    round ? (completed ? "Qualified" : "Taking it now") : null,
  ];
  const columns = [
    ["Rank", "w-14 px-5"],
    ["Candidate", "px-3"],
    ["Score", "w-56 px-3"],
    ["Status", "px-3"],
    !live && ["Flags", "px-3"],
    [completed ? "Result" : "Advance", "px-3"],
  ].filter(Boolean);

  return (
    <div {...LOADING}>
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          { label: job?.title ?? crumb("w-28") },
          { label: round ? `${round.title} results` : crumb("w-32") },
        ]}
      />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Skeleton className="size-[52px] shrink-0 !rounded-[15px]" />
          <div className="min-w-0 flex-1">
            {round ? <h1 className="text-title-1">{round.title}</h1> : <TitleBar className="w-[min(16rem,80%)]" />}
            <div className="mt-1.5 flex h-6 flex-wrap items-center gap-2 text-[14px] text-ink-2">
              {round ? (
                <span>
                  Round {round.order}
                  {roundTypeIfNew(round) && ` · ${roundTypeIfNew(round)}`}
                </span>
              ) : (
                <Bar className="h-3.5 w-28" />
              )}
              {round?.status ? <RoundStatusBadge status={round.status} /> : <Bar className="h-6 w-16" />}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <ButtonShape icon={<Settings2 className="size-4" />}>Setup</ButtonShape>
          <ButtonShape icon={<Workflow className="size-4" />}>Pipeline</ButtonShape>
        </div>
      </div>

      <Card className="mb-6 overflow-x-auto p-2 scrollbar-thin">
        <dl className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(128px, 1fr))" }}>
          {stats.map((label, i) => (
            <div key={i} className="px-5 py-4">
              <dt className="flex h-5 items-center text-[13px] font-medium whitespace-nowrap text-ink-2">
                {label ?? <Bar className="h-3 w-20" />}
              </dt>
              <dd className="mt-1.5 flex h-8 items-end">
                <Skeleton className="h-7 w-12 !rounded-lg" />
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      {live && status !== "draft" && (
        <Card className="mb-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-4">
            <div>
              <h2 className="text-title-3">Sessions</h2>
              <Line text="mt-0.5 text-[13px]" className="w-52" />
            </div>
          </div>
          <SessionRowsSkeleton open={status === "open"} />
        </Card>
      )}

      {status === "open" && (
        <Card className="mb-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <h2 className="text-title-3">Cutoff</h2>
                <p className="mt-0.5 text-[14px] text-ink-2">Nothing changes for candidates until you finalise.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedShape
                  active={["score", "top_n", "percentile"].indexOf(round?.cutoff_type ?? "score")}
                  options={["score", "top_n", "percentile"].map((t) => CUTOFF_LABEL[t])}
                />
                <Field label="Min score %" width="w-10" className="w-40" />
              </div>
              <Line text="text-[13px]" className="w-72" />
            </div>
            <div className="w-full rounded-2xl bg-fill/60 p-5 sm:w-72">
              <div className="text-[13px] text-ink-2">Moving to the next round</div>
              <Skeleton className="mt-2 h-9 w-20 !rounded-lg" />
              <Bar className="mt-4 h-10 w-full" />
            </div>
          </div>
        </Card>
      )}

      {completed && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-success-soft p-4 text-[14px] text-success">
          <CheckCircle2 className="size-4 shrink-0" />
          <Line text="text-[14px]" className="w-96" />
          <span className="ml-auto font-medium">Back to pipeline</span>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead className="border-b border-hairline text-[12px] text-ink-2">
              <tr>
                {columns.map(([label, cls]) => (
                  <th key={label} className={clsx("py-3 font-medium", cls)}>
                    {label}
                  </th>
                ))}
                <th className="w-24" />
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {RESULT_ROWS.map(([name, email, badge], i) => (
                <tr key={i}>
                  <td className="px-5 py-3">
                    <Bar className="h-3.5 w-4" />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <SkeletonCircle size={32} />
                      <div className="min-w-0 flex-1">
                        <Line text="text-[14px]" className={name} />
                        <Line text="text-[12px]" className={email} />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <Bar className="h-1.5 w-24" />
                      <Bar className="h-3.5 w-8" />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Bar className={clsx("h-6", badge)} />
                  </td>
                  {!live && (
                    <td className="px-3 py-3">
                      <Bar className="h-3.5 w-4" />
                    </td>
                  )}
                  <td className="px-3 py-3">
                    {completed ? <Bar className="h-3.5 w-12" /> : <Bar className="h-[31px] w-[51px]" />}
                  </td>
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** A live round's sessions in outline: a row per candidate, with the buttons an open round has. */
export function SessionRowsSkeleton({ open }) {
  return (
    <ul {...LOADING} className="divide-y divide-hairline border-t border-hairline">
      {[
        ["w-32", "w-56"],
        ["w-28", "w-48"],
        ["w-36", "w-52"],
      ].map(([name, meta], i) => (
        <li key={i} className="flex flex-wrap items-center gap-4 px-6 py-3.5">
          <SkeletonCircle size={36} />
          <div className="min-w-40 flex-1">
            <div className="flex h-[22px] items-center">
              <Bar className={clsx("h-3.5", name)} />
            </div>
            <div className="flex h-[18px] items-center">
              <Bar className={clsx("h-3 max-w-full", meta)} />
            </div>
          </div>
          <Bar className="h-6 w-20" />
          {open && (
            <>
              <Bar className="h-8 w-[108px]" />
              <Bar className="size-8" />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ candidates */

/** The candidates page: its title, the search and filters as the address sets them, then the table. */
export function CandidatesSkeleton() {
  const [params] = useSearchParams();
  const status = params.get("status");
  return (
    <div {...LOADING}>
      <PageHeader title="Candidates" />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchShape placeholder="Search name or email" value={params.get("search")} className="w-full sm:w-72" />
        {params.get("job") ? <Bar className="h-9 w-36" /> : <FilterShape>All jobs</FilterShape>}
        <FilterShape active={!!status}>{APPLICATION_STATUS[status]?.label ?? "Any status"}</FilterShape>
      </div>
      <Card className="overflow-hidden">
        <CandidatesTableSkeleton />
      </Card>
    </div>
  );
}

function CandidatesHead() {
  return (
    <thead>
      <tr className="border-b border-hairline text-[12px] font-medium text-ink-2">
        <th className="px-6 py-3 font-medium">Candidate</th>
        <th className="px-3 py-3 font-medium">Stage</th>
        <th className="px-3 py-3 font-medium">Latest score</th>
        <th className="px-3 py-3 font-medium">Status</th>
        <th className="px-6 py-3 text-right font-medium">Applied</th>
      </tr>
    </thead>
  );
}

/* Name, headline, stage, score and applied widths per placeholder row, so they read like different people. */
const CANDIDATE_ROWS = [
  ["w-28", "w-44", "w-24", "w-24", "w-16"],
  ["w-24", "w-52", "w-4", "w-4", "w-12"],
  ["w-32", "w-36", "w-28", "w-28", "w-16"],
  ["w-20", "w-48", "w-24", "w-4", "w-14"],
  ["w-28", "w-40", "w-4", "w-24", "w-16"],
  ["w-24", "w-44", "w-28", "w-4", "w-12"],
];

/** The candidates table with its real headings, and placeholder rows in the same cells as real ones. */
export function CandidatesTableSkeleton() {
  return (
    <div {...LOADING} className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left [&_td:not(:first-child)]:whitespace-nowrap [&_th]:whitespace-nowrap">
        <CandidatesHead />
        <tbody className="divide-y divide-hairline">
          {CANDIDATE_ROWS.map(([name, line, stage, score, when], i) => (
            <tr key={i}>
              <td className="px-6 py-3.5">
                <div className="flex items-center gap-3">
                  <SkeletonCircle size={38} />
                  <div className="min-w-0">
                    <Line className={name} />
                    <Line text="text-[13px]" className={line} />
                  </div>
                </div>
              </td>
              <td className="px-3 py-3.5">
                <Bar className={clsx("h-3", stage)} />
              </td>
              <td className="px-3 py-3.5">
                <Bar className={clsx("h-3", score)} />
              </td>
              <td className="px-3 py-3.5">
                <Bar className="h-6 w-[84px]" />
              </td>
              <td className="px-6 py-3.5">
                <Bar className={clsx("ml-auto h-3", when)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ application */

function ReviewSection({ title, children }) {
  return (
    <Card className="p-6">
      <h3 className="mb-4 text-title-3">{title}</h3>
      {children}
    </Card>
  );
}

/** A timeline row as ExperienceList draws it: a 48px logo, then role, place and dates. */
function TimelineRowSkeleton() {
  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0">
      <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
      <div className="min-w-0 flex-1 pt-0.5">
        <Bar className="h-4 w-44 max-w-full" />
        <Bar className="mt-2 h-3.5 w-32 max-w-full" />
        <Bar className="mt-2 h-3 w-24" />
      </div>
    </li>
  );
}

/** The candidate before they arrive: the real tabs and section headings, with the person and their history shimmering. */
export function ApplicationReviewSkeleton() {
  const count = <Skeleton className="inline-block h-2.5 w-2 align-middle !rounded-full" />;
  return (
    <div {...LOADING}>
      <div className="mb-5 flex h-5 items-center gap-1.5 text-ink-2">
        <ArrowLeft className="size-4" />
        <Bar className="h-3.5 w-40" />
      </div>
      <div className="mb-8 flex flex-wrap items-start gap-5">
        <SkeletonCircle size={72} />
        <div className="min-w-0 flex-1 basis-48">
          <div className="flex flex-wrap items-center gap-3">
            <TitleBar className="w-[min(16rem,70%)]" />
            <Bar className="h-6 w-24" />
          </div>
          <div className="mt-1 flex h-[26px] items-center">
            <Bar className="h-4 w-64 max-w-full" />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
            {[176, 112, 96, 104].map((w, i) => (
              <div key={i} className="flex h-5 items-center gap-1.5">
                <Skeleton className="size-4 !rounded-[5px]" />
                <Bar className="h-3.5" style={{ width: w }} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Bar className="h-10 w-[120px]" />
        </div>
      </div>
      <Tabs
        className="mb-6"
        value="overview"
        onChange={() => {}}
        options={[
          { value: "overview", label: "Overview" },
          { value: "application", label: "Application" },
          { value: "rounds", label: "Rounds", count },
          { value: "sessions", label: "Live sessions", count },
          { value: "history", label: "History" },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <ReviewSection title="About">
            <div className="space-y-2.5 py-[5px]">
              <Bar className="h-3.5 w-full" />
              <Bar className="h-3.5 w-full" />
              <Bar className="h-3.5 w-2/3" />
            </div>
          </ReviewSection>
          <ReviewSection title="Experience">
            <ol className="divide-y divide-hairline">
              <TimelineRowSkeleton />
              <TimelineRowSkeleton />
            </ol>
          </ReviewSection>
          <ReviewSection title="Education">
            <ol className="divide-y divide-hairline">
              <TimelineRowSkeleton />
            </ol>
          </ReviewSection>
        </div>
        <div className="space-y-6">
          <ReviewSection title="Skills">
            <div className="flex flex-wrap gap-1.5">
              {[64, 88, 52, 76, 60, 92].map((w, i) => (
                <Bar key={i} className="h-[27px]" style={{ width: w }} />
              ))}
            </div>
          </ReviewSection>
          <ReviewSection title="Links">
            <ul className="-mx-2">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex h-11 items-center gap-3 px-2">
                  <Skeleton className="size-7 shrink-0 !rounded-[8px]" />
                  <Bar className="h-3.5 w-20" />
                  <Bar className="ml-auto h-3.5 w-24" />
                </li>
              ))}
            </ul>
          </ReviewSection>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ sessions */

/** The sessions page: its title, the Upcoming/Past switch and the "only mine" toggle, then the day groups. */
export function SessionsSkeleton() {
  return (
    <div {...LOADING}>
      <PageHeader title="Live sessions" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <SegmentedShape options={["Upcoming", "Past"]} />
        <SwitchShape label="Only my interviews" className="w-64" />
      </div>
      <SessionsListSkeleton />
    </div>
  );
}

/* Two days: two sessions on the first, one on the second. Widths are name, round · job, interviewer. */
const SESSION_DAYS = [
  ["w-20", [["w-24", "w-56", "w-20"], ["w-20", "w-60", "w-24"]]],
  ["w-36", [["w-28", "w-52", "w-20"]]],
];

/** Day headings over cards of session rows, laid out in the same lanes as the real ones. */
export function SessionsListSkeleton() {
  return (
    <div {...LOADING} className="space-y-8">
      {SESSION_DAYS.map(([day, rows], d) => (
        <section key={d}>
          <div className="mb-3 flex h-[19.5px] items-center">
            <Bar className={clsx("h-3", day)} />
          </div>
          <Card className="divide-y divide-hairline overflow-hidden">
            {rows.map(([name, line, who], i) => (
              <div key={i} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="w-20 shrink-0">
                  <Line text="text-[17px]" className="w-12" />
                  <Line text="text-[12px]" className="w-14" />
                </div>
                <Skeleton className="size-9 shrink-0 !rounded-[28%]" />
                <div className="flex min-w-[200px] flex-1 items-center gap-3">
                  <SkeletonCircle size={36} />
                  <div className="min-w-0 flex-1">
                    <Line className={name} />
                    <Line text="text-[13px]" className={line} />
                  </div>
                </div>
                <span className="w-36">
                  <Bar className={clsx("h-3", who)} />
                </span>
                <div className="flex w-40 justify-end">
                  <Bar className="h-8 w-[104px]" />
                </div>
              </div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ offers */

/** The offers page: title, the acceptance line shimmering, Letter templates, the status switch and the table. */
export function OffersSkeleton() {
  return (
    <div {...LOADING}>
      <PageHeader
        title="Offers"
        subtitle={<span aria-hidden className="skeleton inline-block h-4 w-72 max-w-full align-middle !rounded-full" />}
        actions={
          <ButtonLink to="/hr/offers/templates" variant="secondary" icon={<LayoutTemplate className="size-4" />}>
            Letter templates
          </ButtonLink>
        }
      />
      <SegmentedShape
        className="mb-6"
        options={["All", "Drafts", "Awaiting", "Accepted", "Declined", "Expired"].map((label) => ({ label, count: true }))}
      />
      <Card className="overflow-hidden">
        <OffersTableSkeleton />
      </Card>
    </div>
  );
}

/* Name, job, CTC and status widths per placeholder row. */
const OFFER_ROWS = [
  ["w-28", "w-32", "w-20", "w-[124px]"],
  ["w-32", "w-28", "w-24", "w-[84px]"],
  ["w-24", "w-36", "w-20", "w-[124px]"],
  ["w-28", "w-24", "w-[88px]", "w-[84px]"],
];

/** The offers table with its real headings and placeholder rows in the real cells. */
export function OffersTableSkeleton() {
  return (
    <div {...LOADING} className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left">
        <thead>
          <tr className="border-b border-hairline text-[12px] font-medium text-ink-2">
            <th className="px-6 py-3 font-medium">Candidate</th>
            <th className="px-3 py-3 font-medium">CTC</th>
            <th className="px-3 py-3 font-medium">Joining</th>
            <th className="px-3 py-3 font-medium">Respond by</th>
            <th className="px-6 py-3 text-right font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {OFFER_ROWS.map(([name, job, ctc, badge], i) => (
            <tr key={i}>
              <td className="px-6 py-3.5">
                <div className="flex items-center gap-3">
                  <SkeletonCircle size={36} />
                  <div className="min-w-0">
                    <Line className={name} />
                    <Line text="text-[13px]" className={job} />
                  </div>
                </div>
              </td>
              <td className="px-3 py-3.5">
                <Bar className={clsx("h-3.5", ctc)} />
              </td>
              <td className="px-3 py-3.5">
                <Bar className="h-3 w-20" />
              </td>
              <td className="px-3 py-3.5">
                <Bar className="h-3 w-20" />
              </td>
              <td className="px-6 py-3.5">
                <Bar className={clsx("ml-auto h-6", badge)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ offer templates */

/** The templates page: the way back, title and New template, then the list and the editor beside it. */
export function OfferTemplatesSkeleton() {
  const { user } = useAuth();
  return (
    <div {...LOADING}>
      <Link to="/hr/offers" className="mb-5 inline-flex items-center gap-1.5 text-[14px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" />
        Offers
      </Link>
      <PageHeader
        title="Offer letter templates"
        subtitle="Placeholders fill in each candidate's details."
        actions={
          <ButtonShape variant="primary" icon={<Plus className="size-4" />}>
            New template
          </ButtonShape>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Card className="h-fit p-2">
          <TemplateListSkeleton />
        </Card>
        <TemplateEditorSkeleton
          company={user ? (user.company?.name ?? "Your company") : undefined}
          logo={user?.company?.logo}
        />
      </div>
    </div>
  );
}

/** The template list: two entries, the first picked. */
export function TemplateListSkeleton() {
  return (
    <ul {...LOADING}>
      {["w-28", "w-20"].map((w, i) => (
        <li key={w} className={clsx("flex items-center gap-3 rounded-xl px-3 py-2.5", i === 0 && "bg-fill/60")}>
          <FileText className="size-4 shrink-0 text-ink-3 opacity-60" />
          <span className="min-w-0 flex-1 space-y-[7px] py-[3px]">
            <Bar className={clsx("h-3.5", w)} />
            <Bar className="h-2.5 w-24" />
          </span>
        </li>
      ))}
    </ul>
  );
}

const LETTER_LINES = ["w-2/5", "", "w-11/12", "w-3/4", "", "w-full", "w-10/12", "w-2/3", "", "w-11/12", "w-4/5", "", "w-1/3", "w-1/4"];

/**
 * The editor and preview before the templates arrive: real labels and placeholder chips, with the template's
 * name, letter and setting as placeholders, and the letterhead on the preview sheet once the company is known.
 */
export function TemplateEditorSkeleton({ company, logo, placeholders = Object.keys(PLACEHOLDER_LABEL) }) {
  return (
    <div {...LOADING} className="grid gap-6 xl:grid-cols-2">
      <Card className="space-y-4 p-6">
        <Field label="Template name" width="w-40" />
        <div>
          <div className="mb-2 text-[13px] font-medium text-ink-2">Insert a placeholder</div>
          <div aria-hidden className="flex flex-wrap gap-1.5">
            {placeholders.map((p) => (
              <span key={p} className="rounded-full bg-accent-soft px-3 py-1 text-[13px] font-medium text-accent opacity-60">
                {PLACEHOLDER_LABEL[p] ?? p}
              </span>
            ))}
          </div>
        </div>
        <FieldShell label="Letter" floated multiline>
          <div className="w-full px-4 pt-4 pb-3">
            {LETTER_LINES.map((w, i) => (
              <div key={i} className="flex h-6 items-center">
                {w && <Bar className={clsx("h-3", w)} />}
              </div>
            ))}
          </div>
        </FieldShell>
        <SwitchShape label="Default template" description="Used when you create an offer without picking one." />
        <div className="flex items-center justify-between gap-2 border-t border-hairline pt-4">
          <Bar className="h-10 w-24" />
          <Bar className="h-10 w-[132px]" />
        </div>
      </Card>
      <LetterSheet className="h-fit" company={company} logo={logo} label="Preview with sample details" />
    </div>
  );
}

/* ------------------------------------------------------------------ team */

/** The team page: title and Invite for owners, then the members and the pending invitations. */
export function TeamSkeleton() {
  const { user } = useAuth();
  const owner = user?.company?.member_role === "owner";
  return (
    <div {...LOADING}>
      <PageHeader
        title="Team"
        actions={
          owner && (
            <ButtonShape variant="primary" icon={<UserPlus className="size-4" />}>
              Invite
            </ButtonShape>
          )
        }
      />
      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Members"
            subtitle={<span aria-hidden className="skeleton inline-block h-3 w-14 align-middle !rounded-full" />}
          />
          <MembersSkeleton owner={owner} />
        </Card>
        <Card>
          <CardHeader title="Pending invitations" subtitle="Invitations expire after 7 days." />
          <InvitesSkeleton owner={owner} />
        </Card>
      </div>
    </div>
  );
}

/* Name, email · joined, and role badge widths per placeholder member. */
const MEMBER_ROWS = [
  ["w-28", "w-64", "w-[68px]"],
  ["w-32", "w-56", "w-[92px]"],
  ["w-24", "w-60", "w-[84px]"],
];

/** Team members in outline: avatar, name, email line and the role badge, and an owner's menu on everyone else. */
export function MembersSkeleton({ owner }) {
  return (
    <ul {...LOADING} className="divide-y divide-hairline px-6 pb-2">
      {MEMBER_ROWS.map(([name, line, badge], i) => (
        <li key={i} className="flex items-center gap-4 py-3.5">
          <SkeletonCircle size={40} />
          <div className="min-w-0 flex-1">
            <Line className={name} />
            <Line text="text-[13px]" className={line} />
          </div>
          <Bar className={clsx("h-6 shrink-0", badge)} />
          {owner && i > 0 && <SkeletonCircle size={40} className="opacity-50" />}
        </li>
      ))}
    </ul>
  );
}

/** An invitation in outline: the envelope, the address and its line, and Revoke for owners. */
export function InvitesSkeleton({ owner }) {
  return (
    <ul {...LOADING} className="divide-y divide-hairline px-6 pb-2">
      <li className="flex items-center gap-4 py-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-fill text-ink-3">
          <Mail className="size-[18px] opacity-60" />
        </span>
        <div className="min-w-0 flex-1">
          <Line className="w-52" />
          <Line text="text-[13px]" className="w-72" />
        </div>
        {owner && <Bar className="h-8 w-[76px] shrink-0" />}
      </li>
    </ul>
  );
}

/* ------------------------------------------------------------------ company */

/** The company form before it arrives: the real headings, labels and hints, with the company's own details shimmering. */
export function CompanySettingsSkeleton() {
  const { user } = useAuth();
  const owner = !user || user.company?.member_role === "owner";
  return (
    <div {...LOADING}>
      <PageHeader title="Company" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-6 sm:p-8">
          <div className="space-y-5">
            <div className="flex items-center gap-5">
              <Skeleton className="size-[72px] shrink-0 !rounded-[22%]" />
              <div>
                <Bar className="h-8 w-32" />
                <p className="mt-1.5 text-[12px] text-ink-3">Square PNG or JPG, at least 256 × 256.</p>
              </div>
            </div>
            <Field label="Company name" required width="w-40" />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Website" width="w-36" />
              <Field label="Industry" width="w-28" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Company size" select width="w-20" />
              <Field label="Registration number" width="w-36" hint="CIN, GSTIN or equivalent — helps verification." />
            </div>
            <Field label="About the company" rows={5} lines={4} hint="Shown on every job you post." />
            <Field
              label="Candidate replies go to"
              width="w-44"
              hint="Optional. Emails to candidates come from SkillHire; when they hit reply, it goes here. Leave empty to send replies to the recruiter who handled them."
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="City" width="w-20" />
              <Field label="State" width="w-24" />
              <Field label="Country" width="w-16" />
            </div>
          </div>
          <div className="mt-8 flex items-center justify-end gap-3 border-t border-hairline pt-5">
            {owner ? (
              <Bar className="h-10 w-36" />
            ) : (
              <span className="mr-auto text-[13px] text-ink-2">Only the company owner can edit these details.</span>
            )}
          </div>
        </Card>
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <Skeleton className="size-12 shrink-0 !rounded-2xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-6 w-24 !rounded-lg" />
                <Bar className="mt-2 h-3.5 w-full" />
                <Bar className="mt-1.5 h-3.5 w-2/3" />
              </div>
            </div>
            <dl className="mt-5 space-y-3 border-t border-hairline pt-5 text-[14px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-ink-2">
                  <AtSign className="size-4" />
                  Email domain
                </dt>
                <Bar className="h-3.5 w-28" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-ink-2">
                  <Building2 className="size-4" />
                  Team
                </dt>
                <Bar className="h-3.5 w-20" />
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ profile */

const PROFILE_STATS = ["Jobs posted", "Candidates", "Interviews", "Decisions", "Offers sent", "Hires"];

function ProfileSectionShape({ title, action, children }) {
  return (
    <section className="card p-6 sm:p-8">
      <div className="mb-5 flex min-h-8 items-center justify-between gap-4">
        <h2 className="text-title-3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function FactsSkeleton({ widths, className }) {
  return (
    <ul className={clsx("space-y-3", className)}>
      {widths.map((w, i) => (
        <li key={i} className="flex h-5 items-center gap-3">
          <Skeleton className="size-4 shrink-0 !rounded-[5px]" />
          <Bar className="h-3.5" style={{ width: w }} />
        </li>
      ))}
    </ul>
  );
}

/** The profile before it arrives: the real headings, labels and links, with your details and numbers shimmering. */
export function ProfileSkeleton() {
  return (
    <div {...LOADING} className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:sticky xl:top-24 xl:grid-cols-1">
          <div className="card p-6 sm:p-7">
            <div className="flex items-center gap-4">
              <SkeletonCircle size={80} />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-7 w-36 !rounded-lg" />
                <Bar className="mt-2 h-3.5 w-28" />
              </div>
            </div>
            <ButtonShape className="mt-6 w-full">Edit profile</ButtonShape>
            <FactsSkeleton widths={[120, 176, 132, 168]} className="mt-6 border-t border-hairline pt-6" />
          </div>
          <div className="card p-6 sm:p-7">
            <div className="flex items-center gap-3.5">
              <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
              <div className="min-w-0 flex-1">
                <Bar className="h-4 w-32" />
                <Bar className="mt-2 h-3 w-24" />
              </div>
            </div>
            <FactsSkeleton widths={[150, 96, 160]} className="mt-5" />
            <div className="mt-5 border-t border-hairline pt-4">
              <TextLink to="/hr/settings">Company settings</TextLink>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="grid grid-cols-2 gap-px bg-hairline sm:grid-cols-3">
              {PROFILE_STATS.map((label) => (
                <div key={label} className="bg-surface px-6 py-5 sm:px-7 sm:py-6">
                  <div className="text-[13px] font-medium text-ink-2">{label}</div>
                  <Skeleton className="mt-2 h-[30px] w-10 !rounded-lg" />
                </div>
              ))}
            </div>
          </section>

          <ProfileSectionShape title="About" action={<SkeletonCircle size={32} className="-mr-1.5 opacity-50" />}>
            <div className="space-y-3">
              <Bar className="h-4 w-full" />
              <Bar className="h-4 w-4/5" />
            </div>
          </ProfileSectionShape>

          <ProfileSectionShape title="Coming up" action={<TextLink to="/hr/sessions">All sessions</TextLink>}>
            <div className="flex items-start gap-4">
              <Skeleton className="mt-0.5 h-[50px] w-12 shrink-0 !rounded-[12px]" />
              <div className="min-w-0 flex-1">
                <Bar className="h-3.5 w-20" />
                <ul className="mt-2 space-y-1">
                  {[0, 1].map((i) => (
                    <li key={i} className="flex items-center gap-3 py-2">
                      <Bar className="h-3.5 w-[66px] shrink-0" />
                      <SkeletonCircle size={32} />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Bar className="h-3.5 w-28" />
                        <Bar className="h-3 w-40 max-w-full" />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </ProfileSectionShape>

          <ProfileSectionShape title="Jobs you posted" action={<TextLink to="/hr/jobs">All jobs</TextLink>}>
            <ul className="-mx-3 divide-y divide-hairline">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-4 px-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <Bar className="h-4 w-48 max-w-full" />
                    <Bar className="mt-2 h-3 w-36 max-w-full" />
                  </div>
                  <Bar className="h-6 w-16 shrink-0" />
                </li>
              ))}
            </ul>
          </ProfileSectionShape>

          <ProfileSectionShape title="Your recent activity">
            <Bar className="h-3 w-12" />
            <ul className="mt-2">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-start gap-3 py-2">
                  <SkeletonCircle size={36} />
                  <div className="min-w-0 flex-1 space-y-2 pt-1">
                    <Bar className="h-3.5 w-64 max-w-full" />
                    <Bar className="h-3 w-32" />
                  </div>
                </li>
              ))}
            </ul>
          </ProfileSectionShape>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ session room */

/*
 * The call's stage is always dark, whatever the app's appearance, so its placeholder carries its own light-on-dark
 * skeleton and shimmer colours.
 */
const ON_DARK = {
  "--skeleton": "rgb(255 255 255 / 0.08)",
  "--skeleton-sheen": "rgb(255 255 255 / 0.1)",
  "--ink": "rgb(255 255 255 / 0.95)",
  "--ink-2": "rgb(255 255 255 / 0.7)",
  "--ink-3": "rgb(255 255 255 / 0.4)",
};

/** The call warming up: where the other person's tile will be, and a quiet line saying what's happening. */
export function Connecting() {
  return (
    <div role="status" className="flex flex-col items-center gap-5" style={ON_DARK}>
      <SkeletonCircle size={96} />
      <Bar className="h-3.5 w-32" />
      <span className="text-shimmer text-[15px] font-medium">Connecting to the call</span>
    </div>
  );
}

/**
 * The whole room before it arrives: the back button, title and Leave over the dark stage, and the side panel with
 * the candidate, the hosting note, the panel switch, the panel and the no-show button.
 */
export function SessionRoomSkeleton() {
  return (
    <div {...LOADING} className="flex h-dvh flex-col bg-canvas lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col p-3 lg:p-4 lg:pr-2">
        <div className="mb-3 flex items-center gap-3 px-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-full text-ink-2">
            <ArrowLeft className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <Line className="w-56" />
            <Line text="text-[12px]" className="w-40" />
          </div>
          <ButtonShape size="sm" icon={<LogOut className="size-4" />}>
            Leave
          </ButtonShape>
        </div>
        <div className="relative min-h-[320px] flex-1 overflow-hidden rounded-[24px] bg-[#111]">
          <div className="absolute inset-0 grid place-items-center">
            <Connecting />
          </div>
        </div>
      </div>
      <aside className="flex max-h-[55vh] w-full flex-col border-t border-hairline bg-surface lg:max-h-none lg:w-[400px] lg:border-t-0 lg:border-l">
        <div className="border-b border-hairline p-5">
          <div className="flex items-center gap-3">
            <SkeletonCircle size={44} />
            <div className="min-w-0 flex-1">
              <Line text="text-[16px]" className="w-36" />
              <Line text="text-[13px]" className="w-48" />
            </div>
            <Skeleton className="size-9 shrink-0 !rounded-[28%]" />
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-accent-soft px-3 py-2.5 text-[13px] text-accent">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 flex-1">
              Join first to host the call.{" "}
              <Skeleton className="inline-block h-[0.8em] w-24 align-[-0.05em] !rounded-full opacity-60" />
            </span>
          </div>
          <div className="mt-4">
            <SegmentedShape fill className="w-full" options={[{ label: <Bar className="h-3 w-10" /> }, "Scorecard"]} />
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-hidden p-5">
          <Line text="text-[15px]" className="w-24" />
          <Skeleton className="h-28 !rounded-2xl" />
          <Bar className="h-10 w-full" />
        </div>
        <div className="border-t border-hairline p-4">
          <ButtonShape variant="ghost" size="sm" icon={<UserX className="size-4" />} className="w-full text-danger">
            Candidate didn't show up
          </ButtonShape>
        </div>
      </aside>
    </div>
  );
}
