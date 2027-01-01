import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CalendarPlus, CheckCircle2, Eye, Flag, Hourglass, Settings2, Users, Workflow } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { AttemptReview } from "@/components/hr-jobs/AttemptReview";
import { ExtendModal } from "@/components/hr-jobs/ExtendModal";
import { SessionsPanel } from "@/components/hr-jobs/SessionsPanel";
import { Breadcrumbs, CUTOFF_LABEL, describeCutoff, RoundStatusBadge } from "@/components/hr-jobs/shared";
import { RoundIcon, useTitle } from "@/components/domain";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  Circled,
  EmptyState,
  Input,
  Segmented,
  Skeleton,
  StatStrip,
  Switch,
  useConfirm,
} from "@/components/ui";
import { api, errorMessage, qs } from "@/lib/api";
import { dateTime, plural, roundTypeIfNew, shortDateTime } from "@/lib/format";
import { rememberRound, RoundResultsSkeleton } from "@/skeletons/hr";

const PROGRESS = {
  invited: { label: "Not started", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "accent" },
  in_progress: { label: "Taking it now", tone: "accent" },
  completed: { label: "Submitted", tone: "neutral" },
  qualified: { label: "Qualified", tone: "success" },
  not_qualified: { label: "Not qualified", tone: "danger" },
  absent: { label: "Absent", tone: "warning" },
};

export default function HrRoundResults() {
  const { id } = useParams();
  const roundId = Number(id);
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [cutoffType, setCutoffType] = useState(null);
  const [cutoffValue, setCutoffValue] = useState("");
  const [debouncedValue, setDebouncedValue] = useState("");
  const [overrides, setOverrides] = useState({});
  const [reviewing, setReviewing] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [extending, setExtending] = useState(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedValue(cutoffValue), 300);
    return () => window.clearTimeout(t);
  }, [cutoffValue]);

  const ranking = useQuery({
    queryKey: ["hr", "ranking", roundId, cutoffType, debouncedValue],
    queryFn: () =>
      api.get(
        `/hr/rounds/${roundId}/ranking/${qs({ cutoff_type: cutoffType ?? undefined, cutoff_value: debouncedValue || undefined })}`,
      ),
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
  });
  const data = ranking.data;
  const round = data?.round;
  useEffect(() => rememberRound(round), [round]);
  const job = useQuery({
    queryKey: ["hr", "job", round?.job],
    queryFn: () => api.get(`/hr/jobs/${round.job}/`),
    enabled: !!round,
  });
  useTitle(round ? `${round.title} results` : "Results");

  // Start from the round's saved cutoff the first time it loads.
  useEffect(() => {
    if (data && cutoffType === null) {
      setCutoffType(data.round.cutoff_type);
      const v = String(Number(data.round.cutoff_value));
      setCutoffValue(v);
      setDebouncedValue(v);
    }
  }, [data, cutoffType]);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const live = round?.round_type === "live_practical" || round?.round_type === "interview";
  const open = round?.status === "open";
  const completed = round?.status === "completed";
  const effective = (row) => (row.percentage === null ? false : (overrides[row.progress_id] ?? row.qualifies));
  const qualifying = rows.filter(effective).length;
  const scored = rows.filter((r) => r.percentage !== null);
  const pendingLive = rows.filter((r) => r.status === "invited" || r.status === "scheduled");
  const waitingForTime = rows.filter((r) => r.status === "invited");
  const average = scored.length
    ? Math.round(scored.reduce((s, r) => s + Number(r.percentage), 0) / scored.length)
    : null;
  const stillTaking = rows.filter((r) => r.status === "in_progress").length;
  const nextChanged = Object.keys(overrides).length;

  const changedOverrides = useMemo(() => {
    const out = {};
    for (const row of rows) {
      const o = overrides[row.progress_id];
      if (o !== undefined && o !== row.qualifies) out[String(row.progress_id)] = o;
    }
    return out;
  }, [overrides, rows]);

  const finalize = useMutation({
    mutationFn: () =>
      api.post(`/hr/rounds/${roundId}/finalize/`, {
        cutoff_type: cutoffType,
        cutoff_value: cutoffValue || "0",
        overrides: changedOverrides,
      }),
    onSuccess: (res) => {
      toast.success(`Round finalised — ${res.qualified} of ${res.total} qualified`, {
        description: "Every candidate has been notified of their result.",
      });
      setOverrides({});
      qc.invalidateQueries({ queryKey: ["hr"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (ranking.isPending) return <RoundResultsSkeleton />;
  if (ranking.isError || !data || !round)
    return (
      <Card>
        <EmptyState title="Results unavailable" body={errorMessage(ranking.error)} />
      </Card>
    );

  const extensions = data.extensions_running ?? 0;
  const finalizeBlocked = live ? pendingLive.length > 0 : stillTaking > 0 || extensions > 0;
  const onFinalize = async () => {
    const ok = await confirm({
      title: `Finalise ${round.title}?`,
      body: (
        <>
          <b className="text-ink">{plural(qualifying, "candidate")}</b> will move on and{" "}
          {plural(rows.length - qualifying, "candidate")} will be told they didn't qualify.
          {nextChanged > 0 && (
            <> You've overridden the cutoff for {plural(Object.keys(changedOverrides).length, "candidate")}.</>
          )}{" "}
          This can't be undone.
        </>
      ),
      confirm: "Finalise and notify",
    });
    if (ok) finalize.mutate();
  };

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          { label: job.data?.title ?? "Job", to: `/hr/jobs/${round.job}` },
          { label: `${round.title} results` },
        ]}
      />
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <RoundIcon type={round.round_type} size={52} />
          <div>
            <h1 className="text-title-1">{round.title}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
              <span>
                Round {round.order}
                {roundTypeIfNew(round) && ` · ${roundTypeIfNew(round)}`}
              </span>
              <RoundStatusBadge status={round.status} />
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <ButtonLink to={`/hr/rounds/${round.id}`} variant="secondary" icon={<Settings2 className="size-4" />}>
            Setup
          </ButtonLink>
          <ButtonLink to={`/hr/jobs/${round.job}`} variant="secondary" icon={<Workflow className="size-4" />}>
            Pipeline
          </ButtonLink>
        </div>
      </header>

      <StatStrip
        className="mb-6"
        items={[
          { label: "In this round", value: rows.length },
          {
            label: live ? "Scored" : "Submitted",
            value: scored.length,
            hint: rows.length ? `${Math.round((100 * scored.length) / rows.length)}%` : undefined,
          },
          { label: "Average", value: average === null ? "–" : `${average}%` },
          completed
            ? { label: "Qualified", value: rows.filter((r) => r.status === "qualified").length, tone: "success" }
            : { label: "Taking it now", value: stillTaking, live: stillTaking > 0 },
        ]}
      />

      {live && round.status !== "draft" && (
        <SessionsPanel round={round} waiting={waitingForTime} target={schedule} setTarget={setSchedule} />
      )}

      {open && (
        <Card className="mb-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <h2 className="text-title-3">Cutoff</h2>
                <p className="mt-0.5 text-[14px] text-ink-2">Nothing changes for candidates until you finalise.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Segmented
                  value={cutoffType ?? "score"}
                  onChange={(v) => {
                    setCutoffType(v);
                    setOverrides({});
                  }}
                  options={["score", "top_n", "percentile"].map((t) => ({ value: t, label: CUTOFF_LABEL[t] }))}
                />
                <Input
                  label={cutoffType === "top_n" ? "Candidates" : cutoffType === "percentile" ? "Top %" : "Min score %"}
                  type="number"
                  min={cutoffType === "top_n" ? 1 : 0}
                  max={cutoffType === "top_n" ? undefined : 100}
                  value={cutoffValue}
                  onChange={(e) => {
                    setCutoffValue(e.target.value);
                    setOverrides({});
                  }}
                  containerClassName="w-40"
                />
              </div>
              <p className="text-[13px] text-ink-2">
                {describeCutoff(cutoffType ?? "score", cutoffValue)}
                {data.threshold !== null && cutoffType !== "score" && (
                  <>
                    {" "}
                    That's a score of <b className="text-ink">{Number(data.threshold).toFixed(1)}%</b> right now.
                  </>
                )}
              </p>
            </div>
            <div className="w-full rounded-2xl bg-fill/60 p-5 sm:w-72">
              <div className="text-[13px] text-ink-2">Moving to the next round</div>
              <motion.div
                key={qualifying}
                initial={{ scale: 0.96, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                className="mt-1 text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums"
              >
                {qualifying}
                <span className="text-[20px] text-ink-3"> / {rows.length}</span>
              </motion.div>
              {Object.keys(changedOverrides).length > 0 && (
                <div className="mt-2 text-[12px] text-accent">
                  Includes {plural(Object.keys(changedOverrides).length, "manual change")}
                </div>
              )}
              <Button
                className="mt-4 w-full"
                loading={finalize.isPending}
                disabled={finalizeBlocked || rows.length === 0}
                onClick={onFinalize}
              >
                Finalise round
              </Button>
              {finalizeBlocked && (
                <p className="mt-2 text-[12px] text-ink-2">
                  {live
                    ? `${plural(pendingLive.length, "candidate")} still need a scorecard or a no-show.`
                    : stillTaking > 0
                      ? `${plural(stillTaking, "candidate")} ${stillTaking === 1 ? "is" : "are"} still taking the test.`
                      : `${plural(extensions, "candidate")} ${extensions === 1 ? "has" : "have"} extra time until ${dateTime(data.extensions_until)}.`}
                </p>
              )}
            </div>
          </div>
        </Card>
      )}

      {completed && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-success-soft p-4 text-[14px] text-success">
          <CheckCircle2 className="size-4 shrink-0" />
          Finalised with {CUTOFF_LABEL[round.cutoff_type].toLowerCase()} {Number(round.cutoff_value)}
          {round.cutoff_type === "top_n" ? "" : "%"}. Candidates have been notified.
          <Link to={`/hr/jobs/${round.job}`} className="ml-auto font-medium underline-offset-4 hover:underline">
            Back to pipeline
          </Link>
        </div>
      )}

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title="No candidates in this round yet"
            body="Candidates appear here once the round starts."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead className="border-b border-hairline text-[12px] text-ink-2">
                <tr>
                  <th className="w-14 px-5 py-3 font-medium">Rank</th>
                  <th className="px-3 py-3 font-medium">Candidate</th>
                  <th className="w-56 px-3 py-3 font-medium">Score</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  {!live && <th className="px-3 py-3 font-medium">Flags</th>}
                  <th className="px-3 py-3 font-medium">{completed ? "Result" : "Advance"}</th>
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {rows.map((row) => {
                  const pct = row.percentage === null ? null : Number(row.percentage);
                  const passes = effective(row);
                  const overridden =
                    overrides[row.progress_id] !== undefined && overrides[row.progress_id] !== row.qualifies;
                  return (
                    <tr
                      key={row.progress_id}
                      className={clsx("transition-colors", open && passes ? "bg-success-soft/40" : "hover:bg-fill/40")}
                    >
                      <td className="px-5 py-3 font-semibold tabular-nums text-ink-2">
                        {row.rank === 1 ? <Circled className="text-ink">1</Circled> : (row.rank ?? "—")}
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          to={`/hr/applications/${row.application_id}`}
                          className="flex items-center gap-3 hover:underline"
                        >
                          <Avatar name={row.candidate.name} src={row.candidate.avatar} size={32} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{row.candidate.name}</span>
                            <span className="block truncate text-[12px] text-ink-2">{row.candidate.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        {pct === null ? (
                          <span className="text-ink-3">—</span>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-fill">
                              <motion.div
                                className={clsx("h-full rounded-full", passes ? "bg-success" : "bg-ink-3")}
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="tabular-nums">{pct.toFixed(0)}%</span>
                            <span className="text-[12px] tabular-nums text-ink-3">
                              {Number(row.score)}/{Number(row.max_score)}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={PROGRESS[row.status].tone}>{PROGRESS[row.status].label}</Badge>
                        {row.extended_until && ["invited", "in_progress"].includes(row.status) && (
                          <div className="mt-1 flex items-center gap-1 text-[12px] text-accent">
                            <Hourglass className="size-3" />
                            Until {shortDateTime(row.extended_until)}
                          </div>
                        )}
                      </td>
                      {!live && (
                        <td className="px-3 py-3">
                          {row.flags > 0 ? (
                            <span className="inline-flex items-center gap-1 text-warning">
                              <Flag className="size-3.5" />
                              {row.flags}
                            </span>
                          ) : (
                            <span className="text-ink-3">0</span>
                          )}
                          {row.auto_submitted && (
                            <div className="mt-1 text-[12px] font-medium text-danger">Auto-submitted</div>
                          )}
                        </td>
                      )}
                      <td className="px-3 py-3">
                        {completed ? (
                          row.hr_override ? (
                            <Badge tone="accent">Manual decision</Badge>
                          ) : (
                            <span className="text-ink-3">Cutoff</span>
                          )
                        ) : open && pct !== null ? (
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={passes}
                              onChange={(v) => setOverrides((o) => ({ ...o, [row.progress_id]: v }))}
                            />
                            {overridden && <span className="text-[12px] font-medium text-accent">Manual</span>}
                          </div>
                        ) : (
                          <span className="text-[12px] whitespace-nowrap text-ink-3">
                            {live ? "Awaiting scorecard" : "Not submitted"}
                          </span>
                        )}
                      </td>
                      <td className="pr-5 text-right whitespace-nowrap">
                        {row.attempt_id && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Eye className="size-3.5" />}
                            onClick={() => setReviewing(row.attempt_id)}
                          >
                            Review
                          </Button>
                        )}
                        {!live && open && ["invited", "in_progress"].includes(row.status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Hourglass className="size-3.5" />}
                            onClick={() => setExtending(row)}
                          >
                            More time
                          </Button>
                        )}
                        {live && open && row.status === "invited" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<CalendarPlus className="size-3.5" />}
                            onClick={() => setSchedule({ mode: "single", row })}
                          >
                            Schedule
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {ranking.isFetching && !ranking.isPending && <Skeleton className="h-0.5 !rounded-none" />}
      </Card>

      <AttemptReview attemptId={reviewing} onClose={() => setReviewing(null)} />
      <ExtendModal round={round} row={extending} onClose={() => setExtending(null)} />
    </>
  );
}
