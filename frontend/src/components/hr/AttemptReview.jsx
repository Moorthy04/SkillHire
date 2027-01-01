import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCopy,
  ClipboardPaste,
  Clock,
  EyeOff,
  Flag,
  Maximize,
  MicVocal,
  MinusCircle,
  UserX,
  Users,
  VideoOff,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import { Badge, EmptyState, Modal, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { isProblem } from "@/lib/languages";

const EVENT = {
  tab_hidden: { label: "Left the test tab", icon: <EyeOff /> },
  window_blur: { label: "Switched to another window", icon: <EyeOff /> },
  fullscreen_exit: { label: "Exited full screen", icon: <Maximize /> },
  copy: { label: "Tried to copy", icon: <ClipboardCopy /> },
  paste: { label: "Tried to paste", icon: <ClipboardPaste /> },
  screenshot: { label: "Tried to take a screenshot", icon: <CameraOff /> },
  no_face: { label: "No face visible", icon: <UserX /> },
  multiple_faces: { label: "More than one face", icon: <Users /> },
  noise: { label: "Background voices or noise", icon: <MicVocal /> },
  camera_off: { label: "Camera stopped", icon: <VideoOff /> },
  snapshot: { label: "Webcam snapshot", icon: <Camera /> },
};

/** The violation limit ended this test. Says so plainly, so the score is read in that light. */
function AutoSubmitted({ violations, limit }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-danger-soft p-4 text-[14px] text-danger">
      <Flag className="mt-0.5 size-4 shrink-0" />
      <span>
        <b>Submitted automatically</b> after {violations} violation{violations === 1 ? "" : "s"}
        {limit ? `, the round's limit of ${limit}` : ""}. The score covers only what was answered before then.
      </span>
    </div>
  );
}

function elapsed(start, at) {
  const s = Math.max(0, Math.round((new Date(at).getTime() - new Date(start).getTime()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function AttemptReview({ attemptId, onClose }) {
  const [view, setView] = useState("answers");
  const { data, isPending } = useQuery({
    queryKey: ["hr", "attempt", attemptId],
    queryFn: () => api.get(`/hr/attempts/${attemptId}/`),
    enabled: attemptId !== null,
  });

  const flags = data?.events.filter((e) => e.kind !== "snapshot") ?? [];
  const snapshots = data?.events.filter((e) => e.snapshot) ?? [];
  const pct = data && Number(data.max_score) ? (100 * Number(data.score)) / Number(data.max_score) : 0;

  return (
    <Modal
      open={attemptId !== null}
      onClose={onClose}
      side
      title={data ? `${data.candidate}'s attempt` : "Attempt"}
      description={data ? `Submitted ${dateTime(data.submitted_at)}` : undefined}
    >
      {isPending || !data ? (
        <AttemptSkeleton view={view} onView={setView} />
      ) : (
        <div className="space-y-6 pb-4">
          {data.auto_submitted && <AutoSubmitted violations={data.violations} limit={data.violation_limit} />}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-fill/70 p-4">
              <div className="text-[12px] text-ink-2">Score</div>
              <div className="mt-1 text-[22px] font-semibold tabular-nums">
                {Number(data.score)}
                <span className="text-[15px] text-ink-3">/{Number(data.max_score)}</span>
              </div>
            </div>
            <div className="rounded-2xl bg-fill/70 p-4">
              <div className="text-[12px] text-ink-2">Percentage</div>
              <div className="mt-1 text-[22px] font-semibold tabular-nums">{pct.toFixed(0)}%</div>
            </div>
            <div className={clsx("rounded-2xl p-4", data.flag_count ? "bg-warning-soft" : "bg-fill/70")}>
              <div className={clsx("text-[12px]", data.flag_count ? "text-warning" : "text-ink-2")}>
                Proctoring flags
              </div>
              <div className={clsx("mt-1 text-[22px] font-semibold tabular-nums", data.flag_count && "text-warning")}>
                {data.flag_count}
              </div>
            </div>
          </div>

          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "answers", label: "Answers", count: data.answers.length },
              { value: "proctoring", label: "Proctoring", count: flags.length },
            ]}
          />

          {view === "answers" ? (
            data.answers.length ? (
              <ol className="space-y-4">
                {data.answers.map((a, i) => {
                  const q = a.question;
                  const score = Number(a.score);
                  const full = score >= Number(q.marks);
                  return (
                    <li key={a.id} className="rounded-2xl border border-hairline p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-ink-3">Question {i + 1}</div>
                          {q.title && <div className="mt-0.5 text-[15px] font-semibold">{q.title}</div>}
                          <p className="mt-1 whitespace-pre-wrap text-[14px] text-ink-2">{q.body}</p>
                        </div>
                        <Badge tone={full ? "success" : score > 0 ? "warning" : "danger"}>
                          {score} / {Number(q.marks)}
                        </Badge>
                      </div>

                      {isProblem(q) ? (
                        <div className="mt-4 space-y-3">
                          {a.code ? (
                            <pre className="max-h-72 overflow-auto rounded-xl bg-[#1d1d1f] p-4 font-mono text-[12.5px] leading-5 text-[#f5f5f7] scrollbar-thin">
                              <div className="mb-2 text-[11px] uppercase tracking-wide text-[#86868b]">
                                {a.language}
                              </div>
                              {a.code}
                            </pre>
                          ) : (
                            <p className="text-[14px] text-ink-3">No code submitted.</p>
                          )}
                          {a.test_results.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {a.test_results.map((t, j) => (
                                <span
                                  key={j}
                                  title={`${t.status} · ${t.time_ms} ms`}
                                  className={clsx(
                                    "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium",
                                    t.passed ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
                                  )}
                                >
                                  {t.passed ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                                  {t.is_sample ? "Sample" : "Hidden"} {j + 1}
                                  {!t.passed && <span className="opacity-70">· {t.status.replace("_", " ")}</span>}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <ul className="mt-4 space-y-1.5">
                          {q.options.map((o) => {
                            const picked = a.selected_options.includes(o.id);
                            const correct = q.correct_options.includes(o.id);
                            return (
                              <li
                                key={o.id}
                                className={clsx(
                                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px]",
                                  correct ? "bg-success-soft" : picked ? "bg-danger-soft" : "bg-fill/50",
                                )}
                              >
                                {correct ? (
                                  <CheckCircle2 className="size-4 text-success" />
                                ) : picked ? (
                                  <XCircle className="size-4 text-danger" />
                                ) : (
                                  <MinusCircle className="size-4 text-ink-3" />
                                )}
                                <span className="flex-1">{o.text}</span>
                                {picked && <span className="text-[12px] font-medium text-ink-2">Their answer</span>}
                              </li>
                            );
                          })}
                          {!a.selected_options.length && <li className="text-[13px] text-ink-3">Not answered</li>}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <EmptyState title="No answers" body="The candidate submitted without answering." />
            )
          ) : (
            <div className="space-y-6">
              {flags.length ? (
                <ol className="relative space-y-1 border-l border-hairline pl-5">
                  {flags.map((e) => (
                    <li key={e.id} className="relative py-2">
                      <span className="absolute -left-[29px] top-2.5 grid size-[18px] place-items-center rounded-full bg-warning-soft text-warning ring-4 ring-elevated [&>svg]:size-2.5">
                        {EVENT[e.kind]?.icon ?? <AlertTriangle />}
                      </span>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[14px] font-medium">{EVENT[e.kind]?.label ?? e.kind}</span>
                        <span className="flex items-center gap-1 text-[12px] tabular-nums text-ink-3">
                          <Clock className="size-3" />
                          {elapsed(data.started_at, e.created_at)}
                        </span>
                      </div>
                      {e.detail && <div className="text-[13px] text-ink-2">{e.detail}</div>}
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState
                  icon={<CheckCircle2 className="size-6" />}
                  title="A clean attempt"
                  body="No proctoring flags were raised."
                  className="!py-8"
                />
              )}
              {snapshots.length > 0 && (
                <div>
                  <h4 className="mb-3 text-headline">Webcam snapshots</h4>
                  <div className="grid grid-cols-3 gap-2">
                    {snapshots.map((s) => (
                      <a
                        key={s.id}
                        href={s.snapshot}
                        target="_blank"
                        rel="noreferrer"
                        className="group relative overflow-hidden rounded-xl bg-fill"
                      >
                        <img
                          src={s.snapshot}
                          alt={`Snapshot at ${elapsed(data.started_at, s.created_at)}`}
                          className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="absolute bottom-1 right-1 rounded-md bg-black/60 px-1.5 text-[11px] tabular-nums text-white">
                          {elapsed(data.started_at, s.created_at)}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/**
 * The attempt in outline: the three figures under their real labels, the Answers/Proctoring switch, and question
 * cards with their options.
 */
function AttemptSkeleton({ view, onView }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-6 pb-4">
      <div className="grid grid-cols-3 gap-3">
        {["Score", "Percentage", "Proctoring flags"].map((label, i) => (
          <div key={label} className="rounded-2xl bg-fill/70 p-4">
            <div className="text-[12px] text-ink-2">{label}</div>
            <div className="mt-1 flex h-[33px] items-center">
              <Skeleton className={clsx("h-5 !rounded-full", i === 0 ? "w-16" : "w-10")} />
            </div>
          </div>
        ))}
      </div>
      <Segmented
        value={view}
        onChange={onView}
        options={[
          { value: "answers", label: "Answers" },
          { value: "proctoring", label: "Proctoring" },
        ]}
      />
      <ol className="space-y-4">
        {[
          ["w-2/5", ["w-3/5", "w-1/2", "w-2/3", "w-2/5"]],
          ["w-1/2", ["w-1/2", "w-3/5", "w-2/5", "w-[55%]"]],
        ].map(([title, options], i) => (
          <li key={i} className="rounded-2xl border border-hairline p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium text-ink-3">Question {i + 1}</div>
                <div className="mt-0.5 flex h-[22px] items-center">
                  <Skeleton className={clsx("h-3.5 !rounded-full", title)} />
                </div>
                <div className="mt-1 flex h-5 items-center">
                  <Skeleton className="h-3 w-[90%] !rounded-full" />
                </div>
              </div>
              <Skeleton className="h-6 w-14 shrink-0 !rounded-full" />
            </div>
            <ul className="mt-4 space-y-1.5">
              {options.map((w, j) => (
                <li key={j} className="flex h-9 items-center gap-2.5 rounded-xl bg-fill/50 px-3">
                  <Skeleton className="size-4 shrink-0 !rounded-full" />
                  <Skeleton className={clsx("h-3 !rounded-full", w)} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
