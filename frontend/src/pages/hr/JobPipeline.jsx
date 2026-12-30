import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Columns3,
  Flag,
  List,
  Lock,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Rocket,
  Settings2,
  Users,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { Breadcrumbs, JobStatusBadge, ProblemList, publishProblems } from "@/components/hr-jobs/shared";
import { ROUND_TONE, StatusBadge, useTitle } from "@/components/domain";
import {
  Avatar,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  IconButton,
  Input,
  Menu,
  Modal,
  PageSpinner,
  SearchField,
  Segmented,
  Skeleton,
  useConfirm,
} from "@/components/ui";
import { ApiError, api, errorMessage, qs } from "@/lib/api";
import {
  ago,
  dateTime,
  fromLocalInput,
  plural,
  toLocalInput,
  untilDeadline,
  WORK_MODE,
  roundTypeIfNew,
} from "@/lib/format";

const ASSESSMENT = new Set(["aptitude", "mcq", "coding"]);
const DECISION = new Set(["final_review", "selected", "on_hold", "offered", "hired", "offer_declined"]);
const VIEW_KEY = "skillhire.pipeline.view";

const DOT = {
  neutral: "bg-ink-3",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  violet: "bg-violet",
};

/* Fizzy-style tints: each column carries its round's colour, faintly. */
const SOFT = {
  neutral: "bg-fill/70",
  accent: "bg-accent-soft/60",
  success: "bg-success-soft/60",
  warning: "bg-warning-soft/60",
  danger: "bg-danger-soft/60",
  violet: "bg-violet-soft/60",
};
const INK = {
  neutral: "text-ink-2",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  violet: "text-violet",
};

/** Which board column an application sits in right now. */
function columnOf(a) {
  if (a.status === "applied") return "applied";
  if (a.status === "in_progress") return a.current_round ? `r${a.current_round}` : "applied";
  if (DECISION.has(a.status)) return "decision";
  return "out";
}

export default function HrJobPipeline() {
  const { id } = useParams();
  const jobId = Number(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [startFor, setStartFor] = useState(null);
  const [problems, setProblems] = useState([]);

  const job = useQuery({ queryKey: ["hr", "job", jobId], queryFn: () => api.get(`/hr/jobs/${jobId}/`) });
  const pipeline = useQuery({
    queryKey: ["hr", "pipeline", jobId],
    queryFn: () => api.get(`/hr/applications/pipeline/?job=${jobId}`),
    refetchInterval: 30_000,
  });
  useTitle(job.data?.title ?? "Pipeline");

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["hr", "job", jobId] });
    qc.invalidateQueries({ queryKey: ["hr", "pipeline", jobId] });
    qc.invalidateQueries({ queryKey: ["hr", "applications"] });
    qc.invalidateQueries({ queryKey: ["hr", "jobs"] });
  };

  const publish = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${jobId}/publish/`),
    onSuccess: () => {
      setProblems([]);
      toast.success("Your job is live");
      refresh();
    },
    onError: (e) => {
      setProblems(publishProblems(e));
      toast.error(errorMessage(e));
    },
  });
  const close = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${jobId}/close/`),
    onSuccess: () => {
      toast.success("Applications are closed", { description: "Candidates already in the process carry on." });
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (job.isPending) return <PageSpinner />;
  if (job.isError || !job.data) {
    return (
      <Card>
        <EmptyState
          title="Job not found"
          action={
            <ButtonLink to="/hr/jobs" variant="secondary">
              Back to jobs
            </ButtonLink>
          }
        />
      </Card>
    );
  }
  const j = job.data;
  const rounds = pipeline.data?.rounds ?? [];
  const statuses = pipeline.data?.statuses ?? {};
  const total = pipeline.data?.total ?? j.applicant_count;

  const askClose = async () => {
    if (
      await confirm({
        title: "Close applications?",
        body: "New candidates won't be able to apply. Everyone already in the process carries on.",
        confirm: "Close applications",
      })
    )
      close.mutate();
  };

  return (
    <>
      <Breadcrumbs items={[{ label: "Jobs", to: "/hr/jobs" }, { label: j.title }]} />
      <header className="mb-9 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-title-1 text-balance">{j.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-ink-2">
            <JobStatusBadge status={j.status} />
            <Meta>{plural(total, "applicant")}</Meta>
            {j.location && <Meta className="max-sm:hidden">{j.location}</Meta>}
            <Meta className="max-sm:hidden">{WORK_MODE[j.work_mode]}</Meta>
            <Meta>{j.status === "published" ? untilDeadline(j.deadline) : `Deadline ${dateTime(j.deadline)}`}</Meta>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {j.status === "published" && (
            <ButtonLink
              to={`/jobs/${j.slug}`}
              target="_blank"
              variant="ghost"
              iconRight={<ArrowUpRight className="size-4" />}
              className="max-sm:!hidden"
            >
              View posting
            </ButtonLink>
          )}
          <ButtonLink to={`/hr/jobs/${jobId}/edit`} variant="secondary" icon={<Pencil className="size-4" />}>
            Edit
          </ButtonLink>
          {j.status === "published" ? (
            <Menu
              trigger={(p) => (
                <IconButton label="More" className="bg-fill" {...p}>
                  <MoreHorizontal className="size-5" />
                </IconButton>
              )}
              items={[
                { label: "View posting", icon: <ArrowUpRight />, onClick: () => window.open(`/jobs/${j.slug}`, "_blank") },
                "divider",
                { label: "Close applications", icon: <XCircle />, danger: true, onClick: askClose },
              ]}
            />
          ) : (
            <Button icon={<Rocket className="size-4" />} loading={publish.isPending} onClick={() => publish.mutate()}>
              {j.status === "closed" ? "Reopen" : "Publish"}
            </Button>
          )}
        </div>
      </header>

      {problems.length > 0 && (
        <div className="mb-6">
          <ProblemList problems={problems} />
        </div>
      )}

      {j.status === "draft" && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-card bg-fill/70 p-4 pl-5">
          <Lock className="size-5 shrink-0 text-ink-2" />
          <p className="min-w-0 flex-1 text-[15px]">
            <b className="font-semibold">Draft.</b>{" "}
            <span className="text-ink-2">Publish to start taking applications.</span>
          </p>
          <ButtonLink to={`/hr/jobs/${jobId}/edit?step=4`} variant="secondary" size="sm">
            Review
          </ButtonLink>
        </div>
      )}

      <RoundRail
        jobId={jobId}
        rounds={rounds}
        statuses={statuses}
        loading={pipeline.isPending}
        jobPublished={j.status !== "draft"}
        onStart={setStartFor}
      />

      <Candidates jobId={jobId} rounds={rounds} statuses={statuses} total={total} />

      <StartRoundModal
        round={startFor}
        onClose={() => setStartFor(null)}
        onStarted={(invited) => {
          toast.success(`Round started, ${plural(invited, "candidate")} invited`, {
            description: "Everyone was notified by email and in the app.",
          });
          setStartFor(null);
          refresh();
        }}
        onSetup={(rid) => navigate(`/hr/rounds/${rid}`)}
      />
    </>
  );
}

function Meta({ children, className }) {
  return (
    <span className={clsx(className, "flex items-center gap-2.5 before:size-[3px] before:rounded-full before:bg-ink-3 before:content-['']")}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ rounds */

/**
 * The rounds as one connected track. Each step shows where it stands in a single line, and the one round
 * that can start next carries the page's only primary button.
 */
function RoundRail({ jobId, rounds, statuses, loading, jobPublished, onStart }) {
  if (loading) return <Skeleton className="mb-12 h-[188px] !rounded-card" />;
  if (rounds.length === 0) {
    return (
      <Card className="mb-12 flex flex-wrap items-center gap-4 p-5">
        <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Plus className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-headline">No rounds yet</div>
          <div className="text-[14px] text-ink-2">Add the tests and interviews candidates go through.</div>
        </div>
        <ButtonLink to={`/hr/jobs/${jobId}/edit?step=3`} size="sm">
          Add rounds
        </ButtonLink>
      </Card>
    );
  }
  const next = rounds.findIndex((r) => r.status === "draft");
  return (
    <Card className="mb-12 overflow-x-auto p-0 scrollbar-thin">
      <ol
        className="grid min-w-max px-6 pt-6 pb-5"
        style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(196px, 1fr))` }}
      >
        {rounds.map((round, i) => (
          <RailStep
            key={round.id}
            round={round}
            index={i}
            last={i === rounds.length - 1}
            previous={rounds[i - 1]}
            isNext={i === next}
            jobPublished={jobPublished}
            waiting={i === 0 ? (statuses.applied ?? 0) : (rounds[i - 1]?.counts.qualified ?? 0)}
            onStart={() => onStart(round)}
          />
        ))}
      </ol>
    </Card>
  );
}

function RailStep({ round, index, last, previous, isNext, jobPublished, waiting, onStart }) {
  const c = round.counts;
  const assessment = ASSESSMENT.has(round.round_type);
  const done = (c.completed ?? 0) + (c.qualified ?? 0) + (c.not_qualified ?? 0) + (c.absent ?? 0);
  const blocked = previous && previous.status !== "completed";
  const startable = round.status === "draft" && isNext && jobPublished && !blocked && waiting > 0;
  const started = round.status !== "draft";

  return (
    <motion.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.5, delay: index * 0.05 }}
      className="relative flex min-w-0 flex-col pr-6"
    >
      {/* node and the track to the next round */}
      <div className="mb-4 flex items-center">
        <span
          className={clsx(
            "relative grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular-nums",
            round.status === "completed" && "bg-success text-white",
            round.status === "open" && "bg-accent text-white",
            round.status === "draft" && "bg-surface text-ink-2 shadow-[inset_0_0_0_1.5px_var(--fill-2)] dark:bg-elevated",
          )}
        >
          {round.status === "open" && (
            <span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-25 motion-reduce:hidden" />
          )}
          {round.status === "completed" ? <Check className="size-4" strokeWidth={3} /> : round.order}
        </span>
        {!last && (
          <span
            className={clsx(
              "-mr-6 ml-3 h-[2px] flex-1 rounded-full",
              round.status === "completed" ? "bg-success/60" : "bg-fill-2",
            )}
          />
        )}
      </div>

      <Link
        to={started ? `/hr/rounds/${round.id}/results` : `/hr/rounds/${round.id}`}
        className="group/step -m-1 rounded-lg p-1 focus-ring"
      >
        <div className="flex items-center gap-1 text-[16px] leading-[1.25] font-semibold tracking-[-0.01em] text-ink">
          <span className="line-clamp-2">{round.title}</span>
          <ArrowRight className="size-3.5 shrink-0 -translate-x-1 text-ink-3 opacity-0 transition-[opacity,translate] duration-200 group-hover/step:translate-x-0 group-hover/step:opacity-100" />
        </div>
        {roundTypeIfNew(round) && <div className="mt-0.5 text-[13px] text-ink-2">{roundTypeIfNew(round)}</div>}
      </Link>

      <div className="mt-3 min-h-[44px] text-[13px]">
        {round.status === "open" && (
          <>
            <div className="mb-1.5 h-1 w-full max-w-[160px] overflow-hidden rounded-full bg-fill-2">
              <motion.div
                className="h-full rounded-full bg-accent"
                initial={{ width: 0 }}
                animate={{ width: `${c.total ? (100 * done) / c.total : 0}%` }}
                transition={{ type: "spring", bounce: 0, duration: 0.8 }}
              />
            </div>
            <div className="tabular-nums text-ink">
              {done} of {c.total} {assessment ? "submitted" : "scored"}
            </div>
            {assessment && (c.in_progress ?? 0) > 0 && (
              <div className="mt-0.5 flex items-center gap-1.5 text-accent">
                <span className="size-1.5 animate-pulse rounded-full bg-current" />
                {c.in_progress} taking it now
              </div>
            )}
            {!assessment && (c.scheduled ?? 0) > 0 && (
              <div className="mt-0.5 text-ink-2">{c.scheduled} scheduled</div>
            )}
            {assessment && round.closes_at && !(c.in_progress > 0) && (
              <div className="mt-0.5 text-ink-3">Closes {dateTime(round.closes_at)}</div>
            )}
          </>
        )}
        {round.status === "completed" && (
          <>
            <div className="font-medium text-success tabular-nums">{c.qualified ?? 0} qualified</div>
            <div className="mt-0.5 text-ink-3 tabular-nums">
              {(c.not_qualified ?? 0) + (c.absent ?? 0)} didn't make it
            </div>
          </>
        )}
        {round.status === "draft" &&
          (startable ? (
            <Button size="sm" icon={<Play className="size-3.5" />} onClick={onStart}>
              Start · {waiting}
            </Button>
          ) : (
            <div className="text-ink-3">
              {!jobPublished
                ? "After publishing"
                : blocked
                  ? `After ${previous?.title}`
                  : waiting
                    ? `${waiting} waiting`
                    : "No one waiting yet"}
            </div>
          ))}
      </div>
    </motion.li>
  );
}

/* ------------------------------------------------------------------ candidates */

function Candidates({ jobId, rounds, statuses, total }) {
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) ?? "board");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 220);
    return () => window.clearTimeout(t);
  }, [search]);
  const changeView = (v) => {
    setView(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h2 className="text-title-2 mr-auto">
          Candidates <span className="text-ink-3 tabular-nums">{total}</span>
        </h2>
        <SearchField value={search} onChange={setSearch} placeholder="Search candidates" className="w-full sm:w-64" />
        <Segmented
          value={view}
          onChange={changeView}
          options={[
            { value: "board", label: <ViewLabel icon={<Columns3 />} text="Board" /> },
            { value: "list", label: <ViewLabel icon={<List />} text="List" /> },
          ]}
        />
      </div>
      {view === "board" ? (
        <Board jobId={jobId} rounds={rounds} search={debounced} />
      ) : (
        <ListView jobId={jobId} rounds={rounds} statuses={statuses} total={total} search={debounced} />
      )}
    </section>
  );
}

function ViewLabel({ icon, text }) {
  return (
    <span className="flex items-center gap-1.5 [&>svg]:size-4">
      {icon}
      {text}
    </span>
  );
}

/**
 * Fizzy-style board: a column per stage with the candidates standing in it. Columns with nobody in them fold
 * into a slim strip, so a five-round job still fits on one screen.
 */
function Board({ jobId, rounds, search }) {
  const list = useQuery({
    queryKey: ["hr", "applications", { job: jobId, board: true, search }],
    queryFn: () => api.get(`/hr/applications/${qs({ job: jobId, search, page_size: 200, ordering: "-created_at" })}`),
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
  });

  const columns = useMemo(() => {
    const cols = [
      { key: "applied", title: "Applied", tone: "neutral", items: [] },
      ...rounds.map((r) => ({ key: `r${r.id}`, title: r.title, tone: ROUND_TONE[r.round_type], round: r, items: [] })),
      { key: "decision", title: "Decision", tone: "success", items: [] },
      { key: "out", title: "Not through", tone: "neutral", items: [], muted: true },
    ];
    const byKey = Object.fromEntries(cols.map((c) => [c.key, c]));
    for (const a of list.data?.results ?? []) (byKey[columnOf(a)] ?? byKey.applied).items.push(a);
    return cols;
  }, [list.data, rounds]);

  if (list.isPending) {
    return (
      <div className="flex gap-3 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-72 w-[272px] shrink-0 !rounded-card" />
        ))}
      </div>
    );
  }
  if ((list.data?.results ?? []).length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Users className="size-6" />}
          title={search ? "No matches" : "No candidates yet"}
          body={search ? "Try another name or email." : "They show up here the moment they apply."}
        />
      </Card>
    );
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 scrollbar-thin sm:-mx-8 sm:px-8">
      <div className="flex min-w-max items-start gap-3">
        {columns.map((col, ci) =>
          col.items.length === 0 ? (
            <FoldedColumn key={col.key} col={col} />
          ) : (
            <Column key={col.key} col={col} index={ci} rounds={rounds} />
          ),
        )}
      </div>
    </div>
  );
}

function ColumnHead({ col }) {
  const r = col.round;
  return (
    <div className="flex h-10 items-center gap-2 px-2.5">
      <span className={clsx("size-2 shrink-0 rounded-full", DOT[col.tone])} />
      {r ? (
        <Link
          to={r.status === "draft" ? `/hr/rounds/${r.id}` : `/hr/rounds/${r.id}/results`}
          className="truncate text-[14px] font-semibold text-ink hover:underline hover:underline-offset-4"
        >
          {col.title}
        </Link>
      ) : (
        <span className="truncate text-[14px] font-semibold">{col.title}</span>
      )}
      <span
        className={clsx(
          "ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-surface px-1.5 text-[12px] font-semibold tabular-nums shadow-card dark:bg-elevated",
          INK[col.tone],
        )}
      >
        {col.items.length}
      </span>
    </div>
  );
}

function Column({ col, index, rounds }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.5, delay: index * 0.04 }}
      className={clsx("w-[280px] shrink-0 rounded-card p-1.5 pb-2", SOFT[col.tone], col.muted && "opacity-80")}
    >
      <ColumnHead col={col} />
      <div className="space-y-2">
        {col.items.map((a) => (
          <CandidateCard key={a.id} app={a} col={col} rounds={rounds} />
        ))}
      </div>
    </motion.div>
  );
}

function FoldedColumn({ col }) {
  return (
    <div
      className={clsx("flex min-h-56 w-12 shrink-0 flex-col items-center gap-3 rounded-full px-1 pt-1.5 pb-5", SOFT[col.tone])}
      title={`${col.title}: nobody here yet`}
    >
      <span
        className={clsx(
          "grid size-9 place-items-center rounded-full bg-surface text-[13px] font-semibold tabular-nums shadow-card dark:bg-elevated",
          INK[col.tone],
        )}
      >
        0
      </span>
      <span
        className={clsx(
          "text-[12px] font-semibold tracking-[0.06em] whitespace-nowrap uppercase [writing-mode:vertical-rl]",
          INK[col.tone],
        )}
      >
        {col.title}
      </span>
    </div>
  );
}

const STEP_STATE = {
  invited: { label: "Invited", tone: "text-ink-2" },
  scheduled: { label: "Scheduled", tone: "text-ink-2" },
  in_progress: { label: "Taking it now", tone: "text-accent", live: true },
  completed: { label: "Submitted", tone: "text-ink-2" },
  absent: { label: "Absent", tone: "text-danger" },
  qualified: { label: "Qualified", tone: "text-success" },
  not_qualified: { label: "Not qualified", tone: "text-danger" },
};

function CandidateCard({ app, col, rounds }) {
  const here = col.round ? app.progress.find((p) => p.round === col.round.id) : null;
  const scored = here?.percentage != null ? here : [...app.progress].reverse().find((p) => p.percentage != null);
  const pct = scored ? Math.round(Number(scored.percentage)) : null;
  const state = here ? STEP_STATE[here.status] : null;
  return (
    <Link
      to={`/hr/applications/${app.id}`}
      className="card-lift block rounded-[16px] bg-surface p-3 shadow-[var(--shadow-card)] focus-ring dark:bg-elevated"
    >
      <div className="flex items-center gap-2.5">
        <Avatar name={app.candidate.name} src={app.candidate.avatar} size={32} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] leading-tight font-semibold">{app.candidate.name}</div>
          <div className="truncate text-[12.5px] text-ink-2">{app.candidate.headline || app.candidate.email}</div>
        </div>
        {pct !== null && (
          <span
            className={clsx(
              "shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums",
              scored.status === "qualified"
                ? "bg-success-soft text-success"
                : scored.status === "not_qualified"
                  ? "bg-danger-soft text-danger"
                  : "bg-fill text-ink",
            )}
          >
            {pct}%
          </span>
        )}
      </div>
      <div className="mt-3 flex h-5 items-center gap-2">
        <Track app={app} rounds={rounds} />
        <span className="ml-auto flex items-center gap-2 text-[12px]">
          {app.flags > 0 && (
            <span className="flex items-center gap-0.5 font-medium text-warning" title="Proctoring flags">
              <Flag className="size-3" />
              {app.flags}
            </span>
          )}
          {state ? (
            <span className={clsx("flex items-center gap-1 font-medium", state.tone)}>
              {state.live && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
              {state.label}
            </span>
          ) : col.key === "decision" || col.key === "out" ? (
            <StatusBadge status={app.status} className="!h-5 !px-2 !text-[11.5px]" />
          ) : (
            <span className="text-ink-3">{ago(app.created_at)}</span>
          )}
        </span>
      </div>
    </Link>
  );
}

/** One short bar per round: green passed, red out, blue where they are now, grey still to come. */
function Track({ app, rounds }) {
  if (rounds.length === 0) return null;
  const byRound = Object.fromEntries(app.progress.map((p) => [p.round, p]));
  return (
    <span className="flex items-center gap-[3px]" aria-hidden>
      {rounds.map((r) => {
        const p = byRound[r.id];
        return (
          <span
            key={r.id}
            className={clsx(
              "h-[5px] w-3.5 rounded-full",
              !p
                ? "bg-fill-2"
                : p.status === "qualified"
                  ? "bg-success"
                  : p.status === "not_qualified" || p.status === "absent"
                    ? "bg-danger/70"
                    : "bg-accent",
            )}
          />
        );
      })}
    </span>
  );
}

/* ------------------------------------------------------------------ list view */

const FILTER_STATUSES = {
  all: undefined,
  applied: "applied",
  in_progress: "in_progress",
  final_review: "final_review",
  decided: undefined,
  not_qualified: "not_qualified",
};

function ListView({ jobId, rounds, statuses, total, search }) {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [search]);

  const list = useQuery({
    queryKey: ["hr", "applications", { job: jobId, filter, search, page }],
    queryFn: () =>
      api.get(
        `/hr/applications/${qs({ job: jobId, status: FILTER_STATUSES[filter], search, page, ordering: "-created_at" })}`,
      ),
    placeholderData: (prev) => prev,
  });
  const rows = (list.data?.results ?? []).filter((a) =>
    filter === "decided"
      ? ["selected", "on_hold", "offered", "hired", "offer_declined", "rejected"].includes(a.status)
      : true,
  );

  return (
    <>
      <Segmented
        className="mb-4 max-w-full overflow-x-auto"
        size="sm"
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setPage(1);
        }}
        options={[
          { value: "all", label: "All", count: total },
          { value: "applied", label: "Applied", count: statuses.applied ?? 0 },
          { value: "in_progress", label: "In rounds", count: statuses.in_progress ?? 0 },
          { value: "final_review", label: "Final review", count: statuses.final_review ?? 0 },
          { value: "decided", label: "Decided" },
          { value: "not_qualified", label: "Not qualified", count: statuses.not_qualified ?? 0 },
        ]}
      />
      <Card className="overflow-hidden">
        {list.isPending ? (
          <div className="divide-y divide-hairline">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 p-4">
                <Skeleton className="size-10 !rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title={search ? "No matches" : "Nobody here yet"}
            body={search ? "Try another name or email." : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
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
                {rows.map((a) => {
                  const scored = [...a.progress].reverse().find((p) => p.percentage !== null);
                  return (
                    <tr key={a.id} className="group relative transition-colors hover:bg-fill/50">
                      <td className="py-3 pr-3 pl-5">
                        <Link
                          to={`/hr/applications/${a.id}`}
                          className="flex items-center gap-3 after:absolute after:inset-0 after:content-['']"
                        >
                          <Avatar name={a.candidate.name} src={a.candidate.avatar} size={36} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{a.candidate.name}</span>
                            <span className="block truncate text-[13px] text-ink-2">
                              {a.candidate.headline || a.candidate.email}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <Track app={a} rounds={rounds} />
                        <div className="mt-1.5 text-[12.5px] text-ink-2">
                          {a.current_round_title ?? (a.progress.length ? "Rounds done" : "Not started")}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {scored ? (
                          <span className="font-semibold">{Number(scored.percentage).toFixed(0)}%</span>
                        ) : (
                          <span className="text-ink-3">–</span>
                        )}
                        {a.flags > 0 && (
                          <span className="mt-0.5 flex items-center justify-end gap-0.5 text-[12px] text-warning">
                            <Flag className="size-3" />
                            {plural(a.flags, "flag")}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-3 py-3 text-ink-2">{ago(a.created_at)}</td>
                      <td className="pr-4">
                        <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.data && (list.data.next || list.data.previous) && (
          <div className="flex items-center justify-between border-t border-hairline px-5 py-3 text-[13px] text-ink-2">
            <span>{plural(list.data.count, "candidate")}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={!list.data.previous} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={!list.data.next} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ start a round */

function StartRoundModal({ round, onClose, onStarted, onSetup }) {
  const assessment = round ? ASSESSMENT.has(round.round_type) : false;
  const [opens, setOpens] = useState("");
  const [closes, setCloses] = useState("");
  const [errors, setErrors] = useState({});
  const detail = useQuery({
    queryKey: ["hr", "round", round?.id],
    queryFn: () => api.get(`/hr/rounds/${round.id}/`),
    enabled: !!round,
  });

  useEffect(() => {
    if (!detail.data) return;
    const start = detail.data.opens_at ? new Date(detail.data.opens_at) : new Date(Date.now() + 10 * 60_000);
    const end = detail.data.closes_at ? new Date(detail.data.closes_at) : new Date(start.getTime() + 2 * 86_400_000);
    setOpens(toLocalInput(start.toISOString()));
    setCloses(toLocalInput(end.toISOString()));
    setErrors({});
  }, [detail.data]);

  const start = useMutation({
    mutationFn: async () => {
      if (assessment && round) {
        await api.patch(`/hr/rounds/${round.id}/`, {
          opens_at: fromLocalInput(opens),
          closes_at: fromLocalInput(closes),
        });
      }
      return api.post(`/hr/rounds/${round.id}/start/`);
    },
    onSuccess: (res) => onStarted(res.invited),
    onError: (e) => {
      if (e instanceof ApiError) {
        setErrors({ opens_at: e.fieldError("opens_at") ?? "", closes_at: e.fieldError("closes_at") ?? "" });
        toast.error(e.message);
      } else toast.error(errorMessage(e));
    },
  });

  const fixed = detail.data?.schedule_mode === "fixed";
  const empty = detail.data && detail.data.question_count === 0 && assessment;
  return (
    <Modal
      open={!!round}
      onClose={onClose}
      title={round ? `Start ${round.title}` : ""}
      description={assessment ? "Everyone invited gets an email with the timing." : "Everyone invited is told they're through."}
      footer={
        <>
          <Button variant="ghost" icon={<Settings2 className="size-4" />} onClick={() => round && onSetup(round.id)} className="mr-auto">
            Setup
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={<Play className="size-4" />} loading={start.isPending} disabled={empty} onClick={() => start.mutate()}>
            Start and notify
          </Button>
        </>
      }
    >
      {detail.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : (
        <div className="space-y-5">
          {assessment && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={fixed ? "Starts at" : "Opens at"}
                type="datetime-local"
                value={opens}
                onChange={(e) => setOpens(e.target.value)}
                error={errors.opens_at || undefined}
              />
              <Input
                label="Closes at"
                type="datetime-local"
                value={closes}
                onChange={(e) => setCloses(e.target.value)}
                error={errors.closes_at || undefined}
              />
            </div>
          )}
          <div className="rounded-2xl bg-fill/60 p-4 text-[14px] leading-[1.5] text-ink-2">
            {assessment ? (
              fixed ? (
                <>
                  Everyone starts together and gets <b className="text-ink">{detail.data?.duration_minutes} minutes</b>.
                  Late entry is allowed for 15 minutes.
                </>
              ) : (
                <>
                  Candidates start any time in the window and get{" "}
                  <b className="text-ink">{detail.data?.duration_minutes} minutes</b> once they begin.
                </>
              )
            ) : (
              <>Then schedule the sessions, in bulk or one by one, from the round's page.</>
            )}
            {empty && <div className="mt-2 font-medium text-warning">This round has no questions yet.</div>}
          </div>
        </div>
      )}
    </Modal>
  );
}
