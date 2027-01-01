import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AppWindow,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Flag,
  Maximize,
  Mic,
  Minus,
  ScanFace,
  Users,
  X,
  XCircle,
} from "lucide-react";

import { Badge, Modal, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { isProblem } from "@/lib/languages";

const EVENT = {
  tab_hidden: { label: "Left the test tab", icon: <AppWindow />, flag: true },
  window_blur: { label: "Switched to another window", icon: <AppWindow />, flag: true },
  fullscreen_exit: { label: "Exited full screen", icon: <Maximize />, flag: true },
  copy: { label: "Tried to copy", icon: <Copy />, flag: true },
  paste: { label: "Tried to paste", icon: <ClipboardPaste />, flag: true },
  screenshot: { label: "Tried to take a screenshot", icon: <CameraOff />, flag: true },
  no_face: { label: "No face visible", icon: <ScanFace />, flag: true },
  multiple_faces: { label: "More than one face", icon: <Users />, flag: true },
  noise: { label: "Background voices or noise", icon: <Mic />, flag: true },
  camera_off: { label: "Camera stopped", icon: <CameraOff />, flag: true },
  snapshot: { label: "Webcam snapshot", icon: <Camera />, flag: false },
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

function offset(start, at) {
  const s = Math.max(0, Math.round((new Date(at).getTime() - new Date(start).getTime()) / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function AttemptReview({ attemptId, onClose }) {
  const attempt = useQuery({
    queryKey: ["hr", "attempt", attemptId],
    queryFn: () => api.get(`/hr/attempts/${attemptId}/`),
    enabled: !!attemptId,
  });
  const a = attempt.data;
  const snapshots = a?.events.filter((e) => e.snapshot) ?? [];
  const flags = a?.events.filter((e) => EVENT[e.kind]?.flag ?? true) ?? [];
  const pct = a && Number(a.max_score) ? Math.round((100 * Number(a.score)) / Number(a.max_score)) : 0;

  return (
    <Modal
      open={!!attemptId}
      onClose={onClose}
      side
      title={a ? a.candidate : "Attempt"}
      description={
        a ? `Submitted ${dateTime(a.submitted_at)}${a.status === "timed_out" ? " · when time ran out" : ""}` : undefined
      }
    >
      {!a ? (
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <div className="space-y-8 pb-6">
          {a.auto_submitted && <AutoSubmitted violations={a.violations} limit={a.violation_limit} />}
          <div className="grid grid-cols-3 gap-3">
            <Summary label="Score" value={`${Number(a.score)} / ${Number(a.max_score)}`} />
            <Summary label="Percentage" value={`${pct}%`} />
            <Summary label="Flags" value={a.flag_count} tone={a.flag_count ? "warning" : undefined} />
          </div>

          <section>
            <h3 className="mb-3 text-title-3">Answers</h3>
            {a.answers.length === 0 && (
              <p className="text-[14px] text-ink-2">The candidate didn't answer any questions.</p>
            )}
            <ol className="space-y-4">
              {a.answers.map((ans, i) => {
                const q = ans.question;
                const full = Number(ans.score) === Number(q.marks);
                const zero = Number(ans.score) <= 0;
                return (
                  <li key={ans.id} className="rounded-2xl border border-hairline p-4">
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[12px] font-medium text-ink-3">Question {i + 1}</span>
                        {q.title && <div className="text-headline">{q.title}</div>}
                        <p className="line-clamp-3 whitespace-pre-line text-[14px] text-ink-2">{q.body}</p>
                      </div>
                      <Badge tone={full ? "success" : zero ? "danger" : "warning"}>
                        {Number(ans.score)} / {Number(q.marks)}
                      </Badge>
                    </div>
                    {isProblem(q) ? (
                      <>
                        <div className="mb-1.5 text-[12px] text-ink-2">{ans.language || "No language chosen"}</div>
                        <pre className="max-h-72 overflow-auto rounded-xl bg-fill p-3 font-mono text-[12px] leading-5 scrollbar-thin">
                          {ans.code || "// No code submitted"}
                        </pre>
                        {ans.test_results.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {ans.test_results.map((r, j) => (
                              <span
                                key={r.case_id}
                                title={r.status}
                                className={clsx(
                                  "flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px]",
                                  r.passed ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
                                )}
                              >
                                {r.passed ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
                                {r.is_sample ? "Sample" : "Hidden"} {j + 1} · {r.status.replace("_", " ")}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {q.options.map((o) => {
                          const picked = ans.selected_options.includes(o.id);
                          const correct = q.correct_options.includes(o.id);
                          return (
                            <li
                              key={o.id}
                              className={clsx(
                                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px]",
                                correct ? "bg-success-soft" : picked ? "bg-danger-soft" : "bg-fill/50",
                              )}
                            >
                              <span
                                className={clsx(
                                  "grid size-5 shrink-0 place-items-center rounded-full text-white",
                                  correct ? "bg-success" : picked ? "bg-danger" : "bg-fill-2",
                                )}
                              >
                                {correct ? (
                                  <Check className="size-3" strokeWidth={3} />
                                ) : picked ? (
                                  <X className="size-3" strokeWidth={3} />
                                ) : (
                                  <Minus className="size-3 text-ink-3" />
                                )}
                              </span>
                              <span className="flex-1">{o.text}</span>
                              {picked && <span className="text-[12px] font-medium text-ink-2">Their answer</span>}
                            </li>
                          );
                        })}
                        {ans.selected_options.length === 0 && (
                          <li className="px-1 text-[13px] text-ink-3">Not answered</li>
                        )}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <section>
            <h3 className="mb-1 text-title-3">Proctoring</h3>
            <p className="mb-3 text-[13px] text-ink-2">
              Times are from the start of the test.{" "}
              {a.auto_submitted
                ? "Leaving the test, copying, pasting and screenshots counted toward the violation limit; camera and microphone flags are for your judgement."
                : "Flags are for your judgement; nothing was auto-submitted."}
            </p>
            {flags.length === 0 ? (
              <div className="flex items-center gap-2 rounded-2xl bg-success-soft p-4 text-[14px] text-success">
                <CheckCircle2 className="size-4" />
                No suspicious activity was recorded.
              </div>
            ) : (
              <ol className="relative space-y-2 border-l border-hairline pl-5">
                {flags.map((e) => {
                  const meta = EVENT[e.kind] ?? { label: e.kind, icon: <Flag />, flag: true };
                  return (
                    <li key={e.id} className="relative">
                      <span className="absolute -left-[29px] top-1 grid size-[18px] place-items-center rounded-full bg-warning-soft text-warning [&>svg]:size-2.5">
                        {meta.icon}
                      </span>
                      <div className="flex items-baseline gap-3 text-[14px]">
                        <span className="w-12 shrink-0 font-mono text-[12px] tabular-nums text-ink-3">
                          {offset(a.started_at, e.created_at)}
                        </span>
                        <span className="font-medium">{meta.label}</span>
                        {e.detail && <span className="truncate text-[13px] text-ink-2">{e.detail}</span>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {snapshots.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 text-[13px] font-medium text-ink-2">Webcam snapshots</div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {snapshots.map((e) => (
                    <a
                      key={e.id}
                      href={e.snapshot}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative overflow-hidden rounded-xl bg-fill"
                    >
                      <img
                        src={e.snapshot}
                        alt={`Snapshot at ${offset(a.started_at, e.created_at)}`}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"
                      />
                      <span
                        className={clsx(
                          "absolute bottom-1 left-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] text-white",
                          EVENT[e.kind]?.flag ? "bg-warning" : "bg-black/50",
                        )}
                      >
                        {offset(a.started_at, e.created_at)}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}

function Summary({ label, value, tone }) {
  return (
    <div className="rounded-2xl bg-fill/60 p-4">
      <div className="text-[12px] text-ink-2">{label}</div>
      <div
        className={clsx(
          "mt-1 text-[22px] font-semibold tabular-nums tracking-[-0.02em]",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </div>
    </div>
  );
}
