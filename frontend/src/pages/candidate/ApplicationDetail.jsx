import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  Camera,
  Check,
  Clock,
  FileSignature,
  Lock,
  MonitorUp,
  MoreHorizontal,
  PartyPopper,
  PlayCircle,
  Timer,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { ACTIVE, isAssessment, PROGRESS_TONE } from "@/components/candidate/shared";
import { Tracker, trackSteps } from "@/components/candidate/Tracker";
import { jobPlace, RoundIcon, StatusBadge, useTitle } from "@/components/domain";
import {
  Badge,
  buttonClass,
  ButtonLink,
  Card,
  EmptyState,
  Handnote,
  IconButton,
  Menu,
  OrgLogo,
  Skeleton,
  useConfirm,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { downloadEvent, sessionEvent } from "@/lib/calendar";
import { date, dateTime, experienceRange, midSentence, money, roundTypeIfNew, salaryRange, timeOfDay } from "@/lib/format";

/** The moment the start button stops working: the end of the last late-entry minute, or the deadline. */
function entryEnds(round) {
  if (round.last_entry_at) return Math.min(new Date(round.last_entry_at).getTime() + 60_000, closesAt(round));
  return closesAt(round);
}

function closesAt(round) {
  return round.closes_at ? new Date(round.closes_at).getTime() : Infinity;
}

function windowText(round) {
  if (!round.opens_at) return null;
  if (round.last_entry_at) return `Starts ${dateTime(round.opens_at)} · join by ${timeOfDay(round.last_entry_at)}`;
  if (round.extended) return `Extended for you · submit by ${dateTime(round.closes_at)}`;
  const opened = new Date(round.opens_at).getTime() <= Date.now();
  return `${opened ? "Opened" : "Opens"} ${dateTime(round.opens_at)} · submit by ${dateTime(round.closes_at)}`;
}

function StatusMessage({ application }) {
  const company = application.job.company.name;
  const messages = {
    applied: {
      tone: "bg-accent-soft text-accent",
      icon: <Clock />,
      title: "Application received",
      body: `${company} will open the first round soon. We'll notify you by email and here.`,
    },
    final_review: {
      tone: "bg-violet-soft text-violet",
      icon: <Check />,
      title: "You've cleared every round",
      body: `The team at ${company} is making its final decision.`,
    },
    selected: {
      tone: "bg-success-soft text-success",
      icon: <PartyPopper />,
      title: "You've been selected!",
      body: "Your offer letter is being prepared.",
    },
    on_hold: {
      tone: "bg-warning-soft text-warning",
      icon: <Clock />,
      title: "On hold",
      body: `${company} has paused this decision and will be in touch.`,
    },
    not_qualified: {
      tone: "bg-fill text-ink-2",
      icon: <XCircle />,
      title: "Not qualified this time",
      body: "Thank you for the effort you put in. Keep going — the right role is out there.",
    },
    rejected: {
      tone: "bg-fill text-ink-2",
      icon: <XCircle />,
      title: "Not selected",
      body: `${company} decided not to move forward. Thank you for your time.`,
    },
    hired: {
      tone: "bg-success-soft text-success",
      icon: <PartyPopper />,
      title: "Welcome aboard",
      body: `You accepted ${company}'s offer. Congratulations!`,
    },
    withdrawn: {
      tone: "bg-fill text-ink-2",
      icon: <XCircle />,
      title: "Withdrawn",
      body: "You withdrew this application.",
    },
  };
  const m = messages[application.status];
  if (!m) return null;
  return (
    <div className={clsx("flex items-start gap-3 rounded-2xl px-5 py-4 [&_svg]:size-5", m.tone)}>
      <span className="mt-0.5 shrink-0">{m.icon}</span>
      <div>
        <div className="font-semibold">{m.title}</div>
        <div className="text-[14px] opacity-90">{m.body}</div>
      </div>
    </div>
  );
}

/** A deadline window: start early enough to get the whole timer. */
function StartBy({ round }) {
  if (!round.start_by_at) return null;
  const now = Date.now();
  const startBy = new Date(round.start_by_at).getTime();
  const left = Math.floor((closesAt(round) - now) / 60_000);
  const late = now > startBy;
  return (
    <span className={clsx("flex basis-full items-center gap-1.5 text-[13px]", late ? "text-warning" : "text-ink-2")}>
      <Timer className="size-3.5" />
      {late
        ? `The deadline is close: you'd have ${left} of the ${round.duration_minutes} minutes.`
        : `Start by ${midSentence(dateTime(round.start_by_at))} to get the full time.`}
    </span>
  );
}

function RoundAction({ application, round }) {
  if (round.status === "locked") return null;
  if (isAssessment(round)) {
    if (round.attempt && round.attempt.status !== "in_progress") return null;
    if (!["invited", "in_progress"].includes(round.status) || round.round_status !== "open") return null;
    const resume = round.attempt?.status === "in_progress";
    if (!resume && round.start_blocker) {
      return (
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-2">
          <Lock className="size-3.5" />
          {round.start_blocker}
        </p>
      );
    }
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ButtonLink to={`/test/${application.id}/${round.id}`} icon={<PlayCircle className="size-4" />}>
          {resume ? "Resume test" : "Start test"}
        </ButtonLink>
        <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
          <Camera className="size-3.5" />
          Laptop with webcam · quiet room · {round.duration_minutes} min
        </span>
        {!resume && <StartBy round={round} />}
      </div>
    );
  }
  const session = round.session;
  if (!session) {
    return round.status === "invited" ? (
      <p className="mt-3 text-[13px] text-ink-2">{application.job.company.name} will schedule your session soon.</p>
    ) : null;
  }
  if (session.status !== "scheduled") return null;
  return (
    <div className="mt-4 rounded-2xl bg-fill p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-medium">
            <CalendarClock className="size-4 text-accent" />
            {dateTime(session.scheduled_at)}
          </div>
          <div className="mt-0.5 text-[13px] text-ink-2">
            {session.duration_minutes} min video call{session.interviewer && ` with ${session.interviewer}`}
            {round.round_type === "live_practical" && " · you'll share your screen and code live"}
          </div>
        </div>
        {session.can_join ? (
          <ButtonLink to={`/session/${session.id}`} icon={<MonitorUp className="size-4" />}>
            Join now
          </ButtonLink>
        ) : (
          <div className="flex gap-2">
            <IconButton
              label="Add to calendar"
              className="border border-hairline bg-surface text-ink shadow-[0_1px_1px_rgb(0_0_0/0.03)]"
              onClick={() => downloadEvent(sessionEvent(application, round))}
            >
              <CalendarPlus className="size-[18px]" />
            </IconButton>
            <ButtonLink to={`/session/${session.id}`} variant="outline">
              Prepare
            </ButtonLink>
          </div>
        )}
      </div>
    </div>
  );
}

function Timeline({ application }) {
  return (
    <ol className="relative">
      {application.rounds.map((round, i) => {
        const last = i === application.rounds.length - 1;
        const locked = round.status === "locked";
        const done = round.status === "qualified";
        const now = Date.now();
        const openNow =
          isAssessment(round) &&
          round.status === "invited" &&
          round.round_status === "open" &&
          (!round.opens_at || new Date(round.opens_at).getTime() <= now) &&
          now < entryEnds(round);
        return (
          <li key={round.id} className="relative flex gap-5 pb-8 last:pb-0">
            {!last && (
              <span
                aria-hidden
                className={clsx(
                  "absolute left-[21px] top-12 bottom-1 w-0.5 rounded-full",
                  done ? "bg-success/50" : "bg-hairline",
                )}
              />
            )}
            <div className={clsx("relative", locked && "opacity-50 grayscale")}>
              <RoundIcon type={round.round_type} size={44} />
              {done && (
                <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-success text-white ring-2 ring-surface">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={clsx("text-headline", locked && "text-ink-2")}>{round.title}</span>
                {openNow ? (
                  <>
                    <Badge tone="accent" dot>
                      Open now
                    </Badge>
                    <Handnote size="sm" arrow="left" tilt={-3} className="max-sm:hidden" delay={0.4}>
                      you're here
                    </Handnote>
                  </>
                ) : (
                  <Badge tone={PROGRESS_TONE[round.status]}>{round.label}</Badge>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-ink-2">
                <span>
                  Round {round.order}
                  {roundTypeIfNew(round) && ` · ${roundTypeIfNew(round)}`}
                </span>
                {isAssessment(round) && (
                  <span className="flex items-center gap-1">
                    <Timer className="size-3" />
                    {round.duration_minutes} min
                  </span>
                )}
              </div>
              {!locked && isAssessment(round) && windowText(round) && round.status !== "qualified" && (
                <div className="mt-1 text-[13px] text-ink-2">{windowText(round)}</div>
              )}
              {!locked && round.instructions && ["invited", "scheduled", "in_progress"].includes(round.status) && (
                <p className="mt-2 max-w-xl whitespace-pre-line text-[14px] text-ink-2">{round.instructions}</p>
              )}
              <RoundAction application={application} round={round} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The job at a glance, beside the process. */
function RoleCard({ job, rounds }) {
  const salary = job.show_salary ? salaryRange(job) : null;
  const facts = [
    ["Team", job.department],
    ["Where", jobPlace(job)],
    ["Experience", experienceRange(job.experience_min, job.experience_max)],
    ["Pay", salary],
    ["Rounds", rounds || null],
  ].filter(([, value]) => value);
  return (
    <Card className="p-6">
      <h3 className="text-headline">The role</h3>
      <dl className="mt-2 -mb-2.5 divide-y divide-hairline">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-2.5 text-[14px]">
            <dt className="shrink-0 text-ink-2">{label}</dt>
            <dd className="min-w-0 text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default function CandidateApplicationDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const query = useQuery({
    queryKey: ["candidate", "application", Number(id)],
    queryFn: () => api.get(`/applications/${id}/`),
    refetchInterval: 60_000,
  });
  const job = useQuery({
    queryKey: ["jobs", "detail", query.data?.job.slug],
    queryFn: () => api.get(`/jobs/${query.data.job.slug}/`),
    enabled: !!query.data && Object.keys(query.data.form_data).length > 0,
  });
  useTitle(query.data ? query.data.job.title : "Application");

  const withdraw = useMutation({
    mutationFn: () => api.post(`/applications/${id}/withdraw/`),
    onSuccess: () => {
      toast.success("Application withdrawn");
      qc.invalidateQueries({ queryKey: ["candidate"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (query.isPending) return <ApplicationSkeleton />;
  if (!query.data)
    return (
      <EmptyState
        title="Application not found"
        action={<ButtonLink to="/applications">Back to applications</ButtonLink>}
      />
    );
  const a = query.data;
  const labels = Object.fromEntries((job.data?.form_fields ?? []).map((f) => [f.key, f.label]));
  const answers = Object.entries(a.form_data).filter(
    ([, v]) => v !== "" && v !== null && !(Array.isArray(v) && !v.length),
  );

  return (
    <div>
      <Link
        to="/applications"
        className="mb-6 inline-flex items-center gap-1.5 text-[15px] text-accent hover:underline"
      >
        <ArrowLeft className="size-4" />
        Applications
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-5">
          <OrgLogo name={a.job.company.name} src={a.job.company.logo} size={64} />
          <div className="min-w-0 flex-1 basis-48">
            <h1 className="text-title-2">{a.job.title}</h1>
            <div className="mt-1 text-[15px] text-ink-2">
              {a.job.company.name} · Applied {date(a.created_at)}
            </div>
            <div className="mt-3">
              <StatusBadge status={a.status} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ButtonLink to={`/jobs/${a.job.slug}`} variant="secondary" size="sm">
              View job
            </ButtonLink>
            {ACTIVE.includes(a.status) && a.status !== "offered" && (
              <Menu
                trigger={(p) => (
                  <IconButton label="More" {...p}>
                    <MoreHorizontal className="size-5" />
                  </IconButton>
                )}
                items={[
                  {
                    label: "Withdraw application",
                    danger: true,
                    icon: <XCircle />,
                    onClick: async () => {
                      const ok = await confirm({
                        title: "Withdraw this application?",
                        body: `${a.job.company.name} will no longer consider you for ${a.job.title}. This can't be undone.`,
                        confirm: "Withdraw",
                        danger: true,
                      });
                      if (ok) withdraw.mutate();
                    },
                  },
                ]}
              />
            )}
          </div>
        </div>
        <Tracker steps={trackSteps(a)} className="mt-8" />
      </Card>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <StatusMessage application={a} />
          {a.offer && (
            <Link
              to={`/offers/${a.offer.id}`}
              className="card group flex items-center gap-4 p-5 transition-shadow hover:shadow-float"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-success-soft text-success">
                <FileSignature className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-headline">
                  {a.offer.status === "sent" ? "You have an offer" : `Offer ${a.offer.status}`}
                </div>
                <div className="text-[13px] text-ink-2">
                  {money(a.offer.ctc, a.offer.currency)} CTC
                  {a.offer.status === "sent" && ` · respond by ${date(a.offer.respond_by)}`}
                </div>
              </div>
              <span className="text-[15px] font-medium text-accent">Open</span>
            </Link>
          )}
          <Card className="p-6 sm:p-8">
            <h2 className="text-title-3 mb-6">Selection process</h2>
            {a.rounds.length ? (
              <Timeline application={a} />
            ) : (
              <p className="text-[15px] text-ink-2">{a.job.company.name} hasn't shared its rounds yet.</p>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <RoleCard job={a.job} rounds={a.rounds.length} />
          {(answers.length > 0 || a.cover_note) && (
            <Card className="p-6">
              <h3 className="text-headline">Your application</h3>
              <dl className="mt-4 space-y-4">
                {answers.map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-[13px] text-ink-2">{labels[key] ?? key}</dt>
                    <dd className="mt-0.5 text-[14px]">
                      {Array.isArray(value)
                        ? value.join(", ")
                        : typeof value === "boolean"
                          ? value
                            ? "Yes"
                            : "No"
                          : /^\d{5,}(\.\d+)?$/.test(String(value))
                            ? Number(value).toLocaleString("en-IN")
                            : String(value)}
                    </dd>
                  </div>
                ))}
                {a.cover_note && (
                  <div>
                    <dt className="text-[13px] text-ink-2">Cover note</dt>
                    <dd className="mt-0.5 whitespace-pre-line text-[14px]">{a.cover_note}</dd>
                  </div>
                )}
              </dl>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

/** One line of text as a placeholder: a box the height of the real line, a bar the height of its letters. */
function Line({ box, bar, className }) {
  return (
    <div className={clsx("flex items-center", box)}>
      <Skeleton className={clsx("max-w-full !rounded-full", bar, className)} />
    </div>
  );
}

/**
 * The application page before it loads, in the page's own wrappers. Everything fixed (the back link, headings,
 * the tracker's first and last steps, the role's labels) is real; only the application's own details shimmer.
 */
function ApplicationSkeleton() {
  const steps = [
    { title: "Applied" },
    { bar: "w-20" },
    { bar: "w-24" },
    { title: "Decision" },
    { title: "Offer" },
  ];
  return (
    <div role="status" aria-label="Loading">
      <Link
        to="/applications"
        className="mb-6 inline-flex items-center gap-1.5 text-[15px] text-accent hover:underline"
      >
        <ArrowLeft className="size-4" />
        Applications
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-5">
          <Skeleton className="size-16 shrink-0 !rounded-[22%]" />
          <div className="min-w-0 flex-1">
            <Line box="h-7" bar="h-[17px]" className="w-[min(17rem,100%)]" />
            <div className="mt-1">
              <Line box="h-[22px]" bar="h-[11px]" className="w-[min(15rem,100%)]" />
            </div>
            <Skeleton className="mt-3 h-6 w-[5.5rem] !rounded-full" />
          </div>
          <span aria-hidden className={buttonClass("secondary", "sm", "pointer-events-none")}>
            View job
          </span>
        </div>
        <ol className="mt-8 flex">
          {steps.map((step, i) => {
            const last = i === steps.length - 1;
            return (
              <li key={i} className={clsx("min-w-0", last ? "shrink-0 sm:flex-1" : "flex-1")}>
                <div className="flex items-center">
                  <Skeleton className="size-6 shrink-0 !rounded-full" />
                  {!last && <Skeleton className="mx-1.5 h-[3px] flex-1 !rounded-full" />}
                </div>
                <div className="pr-3 max-sm:hidden">
                  {step.title ? (
                    <p className="mt-3 line-clamp-2 text-[13px] leading-[1.3] font-semibold text-ink-3">{step.title}</p>
                  ) : (
                    <div className="mt-3">
                      <Line box="h-[17px]" bar="h-[9px]" className={step.bar} />
                    </div>
                  )}
                  {i < 3 && (
                    <div className="mt-0.5">
                      <Line box="h-[17px]" bar="h-2" className="w-12" />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-3.5 sm:hidden">
          <Line box="h-[21px]" bar="h-2.5" className="w-48" />
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-8">
            <h2 className="text-title-3 mb-6">Selection process</h2>
            <ol className="relative">
              {[0, 1, 2].map((i) => (
                <li key={i} className="relative flex gap-5 pb-8 last:pb-0">
                  {i < 2 && (
                    <span aria-hidden className="absolute top-12 bottom-1 left-[21px] w-0.5 rounded-full bg-hairline" />
                  )}
                  <Skeleton className="size-11 shrink-0 !rounded-[28%]" />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Line box="h-6" bar="h-[11px]" className={i === 1 ? "w-36" : "w-28"} />
                      <Skeleton className="h-6 w-[4.5rem] !rounded-full" />
                    </div>
                    <div className="mt-0.5">
                      <Line box="h-[19px]" bar="h-[9px]" className="w-32" />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card className="p-6">
            <h3 className="text-headline">The role</h3>
            <dl className="mt-2 -mb-2.5 divide-y divide-hairline">
              {[
                ["Team", "w-24"],
                ["Where", "w-28"],
                ["Experience", "w-20"],
                ["Rounds", "w-5"],
              ].map(([label, w]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
                  <dt className="shrink-0 text-ink-2">{label}</dt>
                  <dd className="flex min-w-0 justify-end">
                    <Line box="h-[21px]" bar="h-2.5" className={w} />
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}
