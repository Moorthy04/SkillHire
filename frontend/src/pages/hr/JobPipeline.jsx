import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  ChevronRight,
  Flag,
  Inbox,
  Lock,
  Pencil,
  Play,
  Rocket,
  Search,
  Settings2,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import {
  Breadcrumbs,
  JobStatusBadge,
  ProblemList,
  publishProblems,
  RoundStatusBadge,
} from "@/components/hr-jobs/shared";
import { RoundIcon, StatusBadge, useTitle } from "@/components/domain";
import {
  Avatar,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Input,
  Modal,
  PageSpinner,
  ProgressBar,
  Segmented,
  Skeleton,
  useConfirm,
} from "@/components/ui";
import { ApiError, api, errorMessage, qs } from "@/lib/api";
import { ago, dateTime, fromLocalInput, plural, ROUND_TYPE, toLocalInput, untilDeadline } from "@/lib/format";

const ASSESSMENT = new Set(["aptitude", "mcq", "coding"]);

const FILTER_STATUSES = {
  all: undefined,
  applied: "applied",
  in_progress: "in_progress",
  final_review: "final_review",
  decided: undefined,
  not_qualified: "not_qualified",
};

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
  const decided = (statuses.selected ?? 0) + (statuses.on_hold ?? 0) + (statuses.offered ?? 0) + (statuses.hired ?? 0);

  return (
    <>
      <Breadcrumbs items={[{ label: "Jobs", to: "/hr/jobs" }, { label: j.title }]} />
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title-1">{j.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
            <JobStatusBadge status={j.status} />
            <span>{plural(pipeline.data?.total ?? j.applicant_count, "applicant")}</span>
            <span aria-hidden>·</span>
            <span>{j.status === "published" ? untilDeadline(j.deadline) : `Deadline ${dateTime(j.deadline)}`}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/hr/jobs/${jobId}/edit`} variant="secondary" icon={<Pencil className="size-4" />}>
            Edit job
          </ButtonLink>
          {j.status === "published" ? (
            <Button
              variant="secondary"
              icon={<XCircle className="size-4" />}
              loading={close.isPending}
              onClick={async () => {
                if (
                  await confirm({
                    title: "Close applications?",
                    body: "New candidates won't be able to apply. Everyone already in the process carries on.",
                    confirm: "Close applications",
                  })
                )
                  close.mutate();
              }}
            >
              Close applications
            </Button>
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
        <Card className="mb-8 flex flex-wrap items-center gap-4 p-5">
          <span className="grid size-10 place-items-center rounded-full bg-fill text-ink-2">
            <Lock className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-headline">This job is a draft</div>
            <div className="text-[14px] text-ink-2">
              Publish it to start collecting applications. Rounds can start once candidates apply.
            </div>
          </div>
          <ButtonLink to={`/hr/jobs/${jobId}/edit?step=4`} variant="secondary">
            Review &amp; publish
          </ButtonLink>
        </Card>
      )}

      <section className="mb-10">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-title-3">Pipeline</h2>
          <span className="text-[13px] text-ink-2">Each round starts once the one before it is finalised.</span>
        </div>
        {pipeline.isPending ? (
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-56 w-72 shrink-0 !rounded-card" />
            ))}
          </div>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 pb-3 scrollbar-thin sm:-mx-8 sm:px-8">
            <ol className="flex min-w-max items-stretch gap-3">
              <Stage index={0} title="Applied" icon={<Inbox />} tone="neutral">
                <Big value={pipeline.data?.total ?? 0} label="applications" />
                <Line label="Waiting for round 1" value={statuses.applied ?? 0} />
                <Line label="Withdrawn" value={statuses.withdrawn ?? 0} />
              </Stage>
              {rounds.map((round, i) => (
                <RoundStage
                  key={round.id}
                  round={round}
                  index={i + 1}
                  previous={rounds[i - 1]}
                  jobPublished={j.status !== "draft"}
                  waiting={i === 0 ? (statuses.applied ?? 0) : (rounds[i - 1]?.counts.qualified ?? 0)}
                  onStart={() => setStartFor(round)}
                />
              ))}
              <Stage index={rounds.length + 1} title="Final decision" icon={<Trophy />} tone="success" last>
                <Big value={statuses.final_review ?? 0} label="awaiting decision" />
                <Line label="Selected / on hold" value={decided - (statuses.offered ?? 0) - (statuses.hired ?? 0)} />
                <Line label="Offers sent" value={statuses.offered ?? 0} />
                <Line label="Hired" value={statuses.hired ?? 0} strong />
              </Stage>
            </ol>
          </div>
        )}
        {rounds.length === 0 && !pipeline.isPending && (
          <p className="mt-2 text-[14px] text-ink-2">
            No rounds yet.{" "}
            <Link to={`/hr/jobs/${jobId}/edit?step=3`} className="font-medium text-accent hover:underline">
              Add rounds
            </Link>{" "}
            to start assessing candidates.
          </p>
        )}
      </section>

      <Applicants jobId={jobId} statuses={statuses} total={pipeline.data?.total ?? 0} />

      <StartRoundModal
        round={startFor}
        onClose={() => setStartFor(null)}
        onStarted={(invited) => {
          toast.success(`Round started — ${plural(invited, "candidate")} invited`, {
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

const STAGE_TONE = {
  neutral: "bg-fill text-ink-2",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
};

function Stage({ index, title, subtitle, icon, iconNode, tone = "neutral", badge, children, footer, last, active }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, type: "spring", stiffness: 300, damping: 30 }}
      className="flex items-stretch gap-3"
    >
      <Card className={clsx("flex w-72 flex-col p-5", active && "ring-2 ring-accent/40")}>
        <div className="flex items-start gap-3">
          {iconNode ?? (
            <span
              className={clsx(
                "grid size-9 shrink-0 place-items-center rounded-xl [&>svg]:size-[18px]",
                STAGE_TONE[tone],
              )}
            >
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-headline">{title}</div>
            {subtitle && <div className="truncate text-[12px] text-ink-2">{subtitle}</div>}
          </div>
          {badge}
        </div>
        <div className="mt-4 flex-1 space-y-2">{children}</div>
        {footer && <div className="mt-4 flex flex-wrap gap-2">{footer}</div>}
      </Card>
      {!last && <ChevronRight className="size-5 shrink-0 self-center text-ink-3" />}
    </motion.li>
  );
}

function Big({ value, label }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{value}</span>
      <span className="text-[13px] text-ink-2">{label}</span>
    </div>
  );
}

function Line({ label, value, strong, tone }) {
  return (
    <div className="flex items-center justify-between text-[13px]">
      <span className="text-ink-2">{label}</span>
      <span
        className={clsx(
          "tabular-nums",
          strong && "font-semibold",
          tone === "success" && "text-success",
          tone === "danger" && "text-danger",
          tone === "accent" && "text-accent",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function RoundStage({ round, index, previous, jobPublished, waiting, onStart }) {
  const c = round.counts;
  const assessment = ASSESSMENT.has(round.round_type);
  const done = (c.completed ?? 0) + (c.qualified ?? 0) + (c.not_qualified ?? 0) + (c.absent ?? 0);
  const blocked = previous && previous.status !== "completed";
  const footer = (
    <>
      {round.status === "draft" && (
        <Button
          size="sm"
          icon={<Play className="size-3.5" />}
          disabled={!jobPublished || !!blocked || waiting === 0}
          onClick={onStart}
          title={blocked ? `Finish ${previous?.title} first` : waiting === 0 ? "No candidates waiting yet" : undefined}
        >
          Start round
        </Button>
      )}
      {round.status !== "draft" && (
        <ButtonLink
          to={`/hr/rounds/${round.id}/results`}
          size="sm"
          variant={round.status === "open" ? "primary" : "secondary"}
          icon={<BarChart3 className="size-3.5" />}
        >
          {round.status === "open" ? (assessment ? "Results" : "Sessions & results") : "Results"}
        </ButtonLink>
      )}
      <ButtonLink to={`/hr/rounds/${round.id}`} size="sm" variant="ghost" icon={<Settings2 className="size-3.5" />}>
        Setup
      </ButtonLink>
    </>
  );
  return (
    <Stage
      index={index}
      title={`${round.order}. ${round.title}`}
      subtitle={ROUND_TYPE[round.round_type]}
      iconNode={<RoundIcon type={round.round_type} size={36} />}
      badge={<RoundStatusBadge status={round.status} />}
      footer={footer}
      active={round.status === "open"}
    >
      {round.status === "draft" ? (
        <>
          <Big value={waiting} label={index === 1 ? "waiting" : "will be invited"} />
          <p className="text-[13px] text-ink-2">
            {blocked
              ? `Starts after ${previous?.title} is finalised.`
              : waiting
                ? "Ready to start."
                : "Waiting for candidates."}
          </p>
        </>
      ) : (
        <>
          <Big value={c.total} label="invited" />
          {round.status === "open" && (
            <div className="mb-2">
              <ProgressBar value={c.total ? (100 * done) / c.total : 0} />
              <div className="mt-1 text-[12px] text-ink-2">
                {done} of {c.total} {assessment ? "submitted" : "scored"}
              </div>
            </div>
          )}
          {round.status === "open" && assessment && (
            <Line label="Taking it now" value={c.in_progress ?? 0} tone="accent" />
          )}
          {round.status === "open" && !assessment && <Line label="Scheduled" value={c.scheduled ?? 0} tone="accent" />}
          {round.status === "open" && <Line label="Not yet started" value={c.invited ?? 0} />}
          {round.status === "completed" && (
            <>
              <Line label="Qualified" value={c.qualified ?? 0} tone="success" strong />
              <Line label="Not qualified" value={c.not_qualified ?? 0} />
              <Line label="Absent" value={c.absent ?? 0} />
            </>
          )}
          {round.closes_at && round.status === "open" && assessment && (
            <div className="flex items-center gap-1.5 pt-1 text-[12px] text-ink-3">
              <CalendarClock className="size-3.5" />
              Closes {dateTime(round.closes_at)}
            </div>
          )}
        </>
      )}
    </Stage>
  );
}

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
  return (
    <Modal
      open={!!round}
      onClose={onClose}
      title={round ? `Start ${round.title}` : ""}
      description={
        assessment
          ? "Choose when the test is available. Every invited candidate gets an email with the timing."
          : "Invited candidates are told they're through. You then schedule each session."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={<Play className="size-4" />} loading={start.isPending} onClick={() => start.mutate()}>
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
          <div className="rounded-2xl bg-fill/60 p-4 text-[14px] text-ink-2">
            {assessment ? (
              fixed ? (
                <>
                  Everyone starts together at the start time and gets{" "}
                  <b className="text-ink">{detail.data?.duration_minutes} minutes</b>. Late entry is allowed for 15
                  minutes.
                </>
              ) : (
                <>
                  Candidates can start any time in this window and get{" "}
                  <b className="text-ink">{detail.data?.duration_minutes} minutes</b> once they begin.
                </>
              )
            ) : (
              <>After starting, schedule sessions in bulk or one by one from the round's results page.</>
            )}
            {detail.data && detail.data.question_count === 0 && assessment && (
              <div className="mt-2 font-medium text-warning">
                This round has no questions yet.{" "}
                <button type="button" className="underline" onClick={() => round && onSetup(round.id)}>
                  Add them first.
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Applicants({ jobId, statuses, total }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const list = useQuery({
    queryKey: ["hr", "applications", { job: jobId, filter, debounced, page }],
    queryFn: () =>
      api.get(
        `/hr/applications/${qs({ job: jobId, status: FILTER_STATUSES[filter], search: debounced, page, ordering: "-created_at" })}`,
      ),
    placeholderData: (prev) => prev,
  });
  const rows = (list.data?.results ?? []).filter((a) =>
    filter === "decided"
      ? ["selected", "on_hold", "offered", "hired", "offer_declined", "rejected"].includes(a.status)
      : true,
  );

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-title-3">Applicants</h2>
        <Input
          label="Search applicants"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          leading={<Search className="size-[18px]" />}
          containerClassName="w-full sm:w-72"
        />
      </div>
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
            title={debounced ? "No matches" : "No applicants here yet"}
            body={debounced ? "Try a different name or email." : "Applicants appear as soon as they apply."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[14px]">
              <thead className="border-b border-hairline text-[12px] font-medium text-ink-2">
                <tr>
                  <th className="px-5 py-3 font-medium">Candidate</th>
                  <th className="px-3 py-3 font-medium">Progress</th>
                  <th className="px-3 py-3 font-medium">Latest score</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Applied</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {rows.map((a) => {
                  const scored = [...a.progress].reverse().find((p) => p.percentage !== null);
                  return (
                    <tr key={a.id} className="group transition-colors hover:bg-fill/50">
                      <td className="px-5 py-3">
                        <Link to={`/hr/applications/${a.id}`} className="flex items-center gap-3">
                          <Avatar name={a.candidate.name} src={a.candidate.avatar} size={36} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{a.candidate.name}</span>
                            <span className="block truncate text-[12px] text-ink-2">
                              {a.candidate.headline || a.candidate.email}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          {a.progress.map((p) => (
                            <span
                              key={p.id}
                              title={`${p.round_title}: ${p.status.replace("_", " ")}`}
                              className={clsx(
                                "h-1.5 w-6 rounded-full",
                                p.status === "qualified"
                                  ? "bg-success"
                                  : p.status === "not_qualified" || p.status === "absent"
                                    ? "bg-danger/70"
                                    : p.status === "completed"
                                      ? "bg-accent"
                                      : "bg-fill-2",
                              )}
                            />
                          ))}
                          {a.progress.length === 0 && <span className="text-[12px] text-ink-3">Not started</span>}
                        </div>
                        {a.current_round_title && (
                          <div className="mt-1 text-[12px] text-ink-2">{a.current_round_title}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {scored ? (
                          <span>
                            {Number(scored.percentage).toFixed(0)}%
                            <span className="ml-1 text-[12px] text-ink-3">{scored.round_title}</span>
                          </span>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                        {a.flags > 0 && (
                          <span className="ml-2 inline-flex items-center gap-0.5 text-[12px] text-warning">
                            <Flag className="size-3" />
                            {a.flags}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-3 py-3 text-ink-2">{ago(a.created_at)}</td>
                      <td className="pr-4">
                        <Link to={`/hr/applications/${a.id}`} aria-label="Open">
                          <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                        </Link>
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
            <span>{list.data.count} applicants</span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={!list.data.previous}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={!list.data.next} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
