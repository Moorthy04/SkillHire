import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ClipboardX,
  Cloud,
  CloudCheck,
  Eraser,
  Expand,
  Eye,
  EyeOff,
  Flag,
  LayoutGrid,
  Mic,
  MonitorX,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { EditorPane, StatementPane } from "@/components/candidate/CodePane";
import { CameraPreview } from "@/components/candidate/CameraPreview";
import { SplitHandle, useSplit } from "@/components/candidate/Split";
import {
  enterFullscreen,
  exitFullscreen,
  fullscreenSupported,
  requestMedia,
  stopMedia,
  useMicLevel,
  useProctoring,
} from "@/components/candidate/proctoring";
import { isAssessment } from "@/components/candidate/shared";
import { RoundIcon, useTitle } from "@/components/domain";
import { FocusHeader } from "@/components/layout/FocusHeader";
import { LogoMark } from "@/components/layout/Logo";
import { Badge, Button, ButtonLink, Card, Checkbox, EmptyState, Modal, Scribble, Skeleton } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { ROUND_TYPE, timeOfDay } from "@/lib/format";
import { starterFor } from "@/lib/languages";

/* ------------------------------------------------------------------ pre-check */

function CheckRow({ icon, title, body, state }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span
        className={clsx(
          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-[18px]",
          state === "ok"
            ? "bg-success-soft text-success"
            : state === "fail"
              ? "bg-danger-soft text-danger"
              : "bg-fill text-ink-2",
        )}
      >
        {state === "ok" ? <Check strokeWidth={3} /> : icon}
      </span>
      <div className="min-w-0">
        <div className="text-[15px] font-medium">{title}</div>
        <div className="text-[13px] text-ink-2">{body}</div>
      </div>
    </div>
  );
}

function rulesFor(p, limit) {
  const rules = [];
  if (p.fullscreen)
    rules.push({ icon: <Expand />, text: "The test runs in full screen. Leaving full screen is recorded." });
  if (p.tab_switch) rules.push({ icon: <MonitorX />, text: "Switching tabs or windows is recorded." });
  if (p.copy_paste) rules.push({ icon: <ClipboardX />, text: "Copy, paste and right-click are turned off." });
  if (p.screenshots)
    rules.push({
      icon: <CameraOff />,
      text: "Screenshots and printing are blocked. The test hides when another window has focus, and your name is watermarked on it.",
    });
  if (p.webcam)
    rules.push({
      icon: <Camera />,
      text: "Your webcam stays on. Snapshots are taken and shared with the hiring team.",
    });
  if (p.microphone) rules.push({ icon: <Mic />, text: "Your microphone listens for voices and background noise." });
  if (limit)
    rules.push({
      icon: <Flag />,
      text: `Leaving the test, copying, pasting and screenshots each count as a violation. After ${limit}, your test is submitted automatically.`,
    });
  rules.push({
    icon: <Timer />,
    text: "The timer can't be paused. Your answers are submitted automatically when time is up.",
  });
  return rules;
}

/** Starting late in a fixed slot, or close to a deadline, means less than the full timer: say so up front. */
function ShortTime({ round }) {
  const now = Date.now();
  const fixed = round.schedule_mode === "fixed" && round.opens_at;
  const ends = Math.min(
    fixed ? new Date(round.opens_at).getTime() + round.duration_minutes * 60_000 : Infinity,
    round.closes_at ? new Date(round.closes_at).getTime() : Infinity,
  );
  const minutes = Math.floor((ends - now) / 60_000);
  if (!Number.isFinite(ends) || minutes >= round.duration_minutes) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-warning-soft px-4 py-3 text-[14px] text-warning">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span>
        You&rsquo;ll have <b>{Math.max(minutes, 0)} minutes</b>, not {round.duration_minutes}.{" "}
        {fixed ? "Everyone finishes together" : "The test closes"} at {timeOfDay(ends)}.
      </span>
    </div>
  );
}

function PreCheck({ application, round, onStarted }) {
  const rules = round.proctoring;
  const needsMedia = rules.webcam || rules.microphone;
  const [stream, setStream] = useState(null);
  const [mediaError, setMediaError] = useState(null);
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const video = useRef(null);
  const handedOff = useRef(false);
  const level = useMicLevel(rules.microphone ? stream : null);
  const resume = round.attempt?.status === "in_progress";
  const smallScreen = window.innerWidth < 900;

  const ask = useCallback(async () => {
    setMediaError(null);
    try {
      setStream(await requestMedia(rules));
    } catch (e) {
      const denied = e instanceof DOMException && e.name === "NotAllowedError";
      setMediaError(
        denied
          ? "Access was blocked. Allow the camera and microphone in your browser's address bar, then try again."
          : "We couldn't find a working camera or microphone.",
      );
    }
  }, [rules]);

  useEffect(() => {
    if (needsMedia) void ask();
  }, [needsMedia, ask]);
  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream]);
  useEffect(
    () => () => {
      if (!handedOff.current) stopMedia(stream);
    },
    [stream],
  );

  const ready = consent && (!needsMedia || !!stream);

  const start = async () => {
    setStarting(true);
    if (rules.fullscreen) await enterFullscreen(); // needs the click's user activation, so it goes first
    try {
      const attempt = await api.post("/attempts/start/", {
        application: application.id,
        round: round.id,
        consent: true,
      });
      handedOff.current = true;
      onStarted(attempt, stream);
    } catch (e) {
      await exitFullscreen();
      toast.error(errorMessage(e));
      setStarting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <FocusHeader
        icon={<ShieldCheck className="text-success" />}
        label="Secure assessment"
        exitTo={`/applications/${application.id}`}
      />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_380px]">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-4">
            <RoundIcon type={round.round_type} size={56} />
            <div>
              <div className="text-[14px] text-ink-2">
                {application.job.company.name} · {application.job.title}
              </div>
              <h1 className="text-title-1">{round.title}</h1>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone="accent">{ROUND_TYPE[round.round_type]}</Badge>
            <Badge>
              <Timer className="size-3" />
              {round.duration_minutes} minutes
            </Badge>
            {resume && <Badge tone="warning">In progress — the timer is still running</Badge>}
          </div>
          {round.instructions && (
            <Card className="mt-8 p-6">
              <h2 className="text-headline">Instructions</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] text-ink-2">{round.instructions}</p>
            </Card>
          )}
          <Card className="mt-6 p-6">
            <h2 className="text-headline flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" />
              Test rules
            </h2>
            <ul className="mt-4 space-y-3.5">
              {rulesFor(rules, round.violation_limit).map((r) => (
                <li key={r.text} className="flex items-start gap-3.5 text-[14.5px] text-ink-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-fill text-ink-2 [&_svg]:size-4">
                    {r.icon}
                  </span>
                  <span className="pt-1">{r.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </motion.div>

        <motion.aside
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="space-y-4"
        >
          {rules.webcam && (
            <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-black">
              <video ref={video} autoPlay muted playsInline className="size-full -scale-x-100 object-cover" />
              {!stream && (
                <div className="absolute inset-0 grid place-items-center p-6 text-center text-[13px] text-white/70">
                  {mediaError ?? "Waiting for camera…"}
                </div>
              )}
            </div>
          )}
          <Card className="divide-y divide-hairline px-5 py-2">
            {rules.webcam && (
              <CheckRow
                icon={<Camera />}
                title="Camera"
                state={stream?.getVideoTracks().length ? "ok" : mediaError ? "fail" : "wait"}
                body={
                  stream?.getVideoTracks().length ? "Working. Keep your face clearly visible." : "Needed for this test."
                }
              />
            )}
            {rules.microphone && (
              <div>
                <CheckRow
                  icon={<Mic />}
                  title="Microphone"
                  state={stream?.getAudioTracks().length ? "ok" : mediaError ? "fail" : "wait"}
                  body={
                    stream?.getAudioTracks().length ? "Say something to see the level move." : "Needed for this test."
                  }
                />
                {stream && (
                  <div className="mb-3 ml-12 h-1.5 overflow-hidden rounded-full bg-fill">
                    <div
                      className="h-full rounded-full bg-success transition-[width] duration-100"
                      style={{ width: `${Math.round(level * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            )}
            {rules.fullscreen && (
              <CheckRow
                icon={<Expand />}
                title="Full screen"
                state={fullscreenSupported() ? "ok" : "fail"}
                body={
                  fullscreenSupported() ? "Your browser supports it." : "Use a recent Chrome, Edge, Firefox or Safari."
                }
              />
            )}
            {smallScreen && (
              <CheckRow
                icon={<AlertTriangle />}
                title="Screen size"
                state="info"
                body="This test works best on a laptop or desktop."
              />
            )}
          </Card>
          {mediaError && (
            <Button variant="secondary" className="w-full" onClick={ask}>
              Try camera again
            </Button>
          )}
          <Card className="p-5">
            {!resume && <ShortTime round={round} />}
            <Checkbox
              checked={consent}
              onChange={setConsent}
              label="I agree to the test rules"
              description="I'll work alone, and I understand that the activity above is recorded and shared with the hiring team."
            />
            <Button size="lg" className="mt-5 w-full" disabled={!ready} loading={starting} onClick={start}>
              {resume ? "Resume test" : "Start test"}
            </Button>
          </Card>
        </motion.aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ exam */

function initialAnswers(attempt) {
  const saved = new Map(attempt.answers.map((a) => [a.question, a]));
  return Object.fromEntries(
    attempt.questions.map((q) => {
      const a = saved.get(q.id);
      const language = a?.language && q.languages.includes(a.language) ? a.language : (q.languages[0] ?? "");
      const codes = {};
      for (const lang of q.languages) codes[lang] = starterFor(q, lang);
      if (a?.code && a.language) codes[a.language] = a.code;
      return [q.id, { selected: a?.selected_options ?? [], codes, language, marked: !!a?.marked }];
    }),
  );
}

function isAnswered(q, a) {
  if (!a) return false;
  if (q.kind !== "coding") return a.selected.length > 0;
  const code = a.codes[a.language] ?? "";
  return code.trim() !== "" && code.trim() !== starterFor(q, a.language).trim();
}

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

const LETTERS = "ABCDEFGHIJ";

/* The five states every exam palette uses, in the order candidates think about them. */
const STATUS = {
  answered: {
    label: "Answered",
    tile: "bg-[#248a3d] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] dark:bg-[#1f9d45]",
    swatch: "bg-[#248a3d] dark:bg-[#1f9d45]",
  },
  unanswered: {
    label: "Not answered",
    tile: "bg-danger-soft text-danger shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--danger)_28%,transparent)]",
    swatch: "bg-danger-soft shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--danger)_40%,transparent)]",
  },
  unvisited: {
    label: "Not visited",
    tile: "bg-fill text-ink-2",
    swatch: "bg-fill-2",
  },
  marked: {
    label: "Marked for review",
    tile: "bg-[#8944ab] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] dark:bg-[#9a55d6]",
    swatch: "bg-[#8944ab] dark:bg-[#9a55d6]",
  },
  answered_marked: {
    label: "Answered & marked",
    tile: "bg-[#8944ab] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] dark:bg-[#9a55d6]",
    swatch: "bg-[#8944ab] dark:bg-[#9a55d6]",
    dot: true,
  },
};
const STATUS_ORDER = ["answered", "unanswered", "unvisited", "marked", "answered_marked"];

function statusOf(q, a, visited) {
  const done = isAnswered(q, a);
  if (a?.marked) return done ? "answered_marked" : "marked";
  if (done) return "answered";
  return visited ? "unanswered" : "unvisited";
}

function ClockPill({ remaining, total }) {
  const urgent = remaining < 5 * 60_000;
  const critical = remaining < 60_000;
  const fraction = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <motion.span
      animate={critical ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={critical ? { repeat: Infinity, duration: 1 } : undefined}
      className={clsx(
        "flex h-10 items-center gap-2 rounded-full pr-4 pl-3 font-mono text-[15px] font-semibold tabular-nums transition-colors",
        urgent ? "bg-danger-soft text-danger" : "bg-fill text-ink",
      )}
      aria-label={`Time left ${formatClock(remaining)}`}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" className="-rotate-90" aria-hidden>
        <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2.5" />
        <circle
          cx="9"
          cy="9"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - fraction)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      {formatClock(remaining)}
    </motion.span>
  );
}

function SaveState({ saving, error }) {
  if (error)
    return (
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-danger">
        <AlertTriangle className="size-3.5" /> Not saved
      </span>
    );
  return (
    <span className="flex items-center gap-1.5 text-[13px] text-ink-3" aria-live="polite">
      {saving ? <Cloud className="size-3.5" /> : <CloudCheck className="size-3.5" />}
      <span className={clsx("min-w-[3.4em]", saving && "text-shimmer")}>{saving ? "Saving" : "Saved"}</span>
    </span>
  );
}

function McqView({ question, index, total, answer, direction, onSelect, onMark, onClear }) {
  const toggle = (id) => {
    if (question.multiple)
      onSelect(answer.selected.includes(id) ? answer.selected.filter((s) => s !== id) : [...answer.selected, id]);
    else onSelect([id]);
  };
  return (
    <motion.div
      initial={{ opacity: 0, x: 28 * direction }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 * direction }}
      transition={{ type: "spring", bounce: 0, duration: 0.32 }}
      className="mx-auto w-full max-w-[780px] px-6 pt-10 pb-16 sm:px-10 lg:pt-14"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold tracking-[0.02em] text-ink-3 uppercase">
          Question {index + 1} <span className="font-medium">of {total}</span>
        </span>
        <span className="mx-1 h-3.5 w-px bg-hairline" />
        <Badge tone="success">+{Number(question.marks)} marks</Badge>
        {Number(question.negative_marks) > 0 && (
          <Badge tone="danger">−{Number(question.negative_marks)} if wrong</Badge>
        )}
        {question.multiple && <Badge tone="violet">More than one answer</Badge>}
      </div>
      {question.title && <h2 className="text-title-3 mt-5">{question.title}</h2>}
      <p className="mt-5 text-[22px] leading-[1.5] font-medium tracking-[-0.018em] text-pretty whitespace-pre-wrap">
        {question.body}
      </p>
      <div className="mt-9 space-y-3" role={question.multiple ? "group" : "radiogroup"}>
        {question.options.map((option, i) => {
          const on = answer.selected.includes(option.id);
          return (
            <motion.button
              key={option.id}
              type="button"
              role={question.multiple ? "checkbox" : "radio"}
              aria-checked={on}
              whileTap={{ scale: 0.985 }}
              onClick={() => toggle(option.id)}
              className={clsx(
                "group flex w-full items-center gap-4 rounded-[18px] px-4 py-4 text-left text-[17px] transition-[background-color,box-shadow] duration-200 focus-ring sm:px-5",
                on
                  ? "bg-accent-soft shadow-[inset_0_0_0_2px_var(--accent)]"
                  : "bg-surface shadow-[inset_0_0_0_1px_var(--hairline),0_1px_2px_rgb(0_0_0/0.03)] hover:shadow-[inset_0_0_0_1px_var(--ink-3)]",
              )}
            >
              <span
                className={clsx(
                  "grid size-9 shrink-0 place-items-center text-[14px] font-bold transition-[background-color,color,transform] duration-200",
                  question.multiple ? "rounded-[10px]" : "rounded-full",
                  on ? "scale-105 bg-accent text-white" : "bg-fill text-ink-2 group-hover:bg-fill-2",
                )}
              >
                {on ? <Check className="size-[18px]" strokeWidth={3} /> : LETTERS[i]}
              </span>
              <span className={clsx("min-w-0 flex-1 whitespace-pre-wrap", on && "font-medium")}>{option.text}</span>
              <span className="kbd hidden opacity-0 transition-opacity group-hover:opacity-100 lg:inline-grid">
                {LETTERS[i]}
              </span>
            </motion.button>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onMark}
          aria-pressed={answer.marked}
          className={clsx(
            "inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors focus-ring",
            answer.marked ? "bg-violet text-white" : "bg-violet-soft text-violet hover:brightness-95",
          )}
        >
          <Bookmark className={clsx("size-4", answer.marked && "fill-current")} />
          {answer.marked ? "Marked for review" : "Mark for review"}
        </button>
        {answer.selected.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-medium text-ink-2 transition-colors hover:bg-fill hover:text-ink focus-ring"
          >
            <Eraser className="size-4" />
            Clear response
          </button>
        )}
      </div>
    </motion.div>
  );
}

function Palette({ questions, answers, visited, current, onGo, filter, onFilter, counts, heading = true }) {
  return (
    <div>
      {heading && (
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em]">Question palette</h2>
          <span className="text-[13px] text-ink-3 tabular-nums">{questions.length} questions</span>
        </div>
      )}
      <div className="grid grid-cols-5 gap-2" role="list">
        {questions.map((q, i) => {
          const status = statusOf(q, answers[q.id], visited.has(q.id));
          const meta = STATUS[status];
          const dim = filter && filter !== status;
          const isCurrent = i === current;
          return (
            <button
              key={q.id}
              type="button"
              role="listitem"
              onClick={() => onGo(i)}
              aria-current={isCurrent ? "step" : undefined}
              aria-label={`Question ${i + 1}, ${meta.label.toLowerCase()}`}
              className={clsx(
                "relative grid aspect-square place-items-center rounded-[14px] text-[15px] font-semibold tabular-nums",
                "transition-[opacity,transform,background-color] duration-200 active:scale-95",
                meta.tile,
                dim && "opacity-25",
              )}
            >
              {isCurrent && (
                <motion.span
                  layoutId="palette-current"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                  className="absolute -inset-[3px] rounded-[17px] shadow-[0_0_0_2px_var(--accent)]"
                />
              )}
              {i + 1}
              {meta.dot && (
                <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-success text-white ring-2 ring-surface">
                  <Check className="size-2.5" strokeWidth={4} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-0.5">
        {STATUS_ORDER.map((key) => {
          const meta = STATUS[key];
          const on = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onFilter(on ? null : key)}
              aria-pressed={on}
              className={clsx(
                "flex h-9 items-center gap-3 rounded-xl px-2.5 text-left text-[13.5px] transition-colors",
                on ? "bg-fill font-medium text-ink" : "text-ink-2 hover:bg-fill",
              )}
            >
              <span className={clsx("relative size-4 shrink-0 rounded-[5px]", meta.swatch)}>
                {meta.dot && (
                  <span className="absolute -top-1 -right-1 size-2 rounded-full bg-success ring-[1.5px] ring-surface" />
                )}
              </span>
              <span className="flex-1">{meta.label}</span>
              <span className="font-semibold text-ink tabular-nums">{counts[key]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VideoFeed({ stream, className }) {
  const el = useRef(null);
  useEffect(() => {
    if (el.current && stream) el.current.srcObject = stream;
  }, [stream]);
  return <video ref={el} autoPlay muted playsInline className={clsx("-scale-x-100 object-cover", className)} />;
}

const FACE = {
  ok: { label: "Face visible", dot: "bg-[#30d158]" },
  missing: { label: "No face visible", dot: "bg-[#ff9f0a]" },
  multiple: { label: "More than one face", dot: "bg-[#ff453a]" },
  off: { label: "Camera starting", dot: "bg-white/60" },
};

function ProctorCard({ stream, faceStatus, flags, rules, violations, limit }) {
  const face = FACE[faceStatus] ?? FACE.off;
  return (
    <div className="rounded-[20px] bg-surface p-2 shadow-card">
      {rules.webcam && stream ? (
        <div className="relative overflow-hidden rounded-[14px] bg-black">
          <VideoFeed stream={stream} className="aspect-[4/3] w-full" />
          <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
            <span className={clsx("size-1.5 rounded-full", face.dot)} />
            {face.label}
          </span>
          <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium text-white backdrop-blur">
            <span className="size-1.5 animate-pulse rounded-full bg-[#ff453a]" />
            REC
          </span>
        </div>
      ) : null}
      <div className="flex items-center gap-2.5 px-2.5 py-2.5 text-[13px]">
        <ShieldCheck className="size-4 text-success" />
        <span className="text-ink-2">Proctored test</span>
        {limit ? (
          <span
            title={`Your test is submitted automatically after ${limit} violations.`}
            className={clsx(
              "ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums",
              violations === 0
                ? "bg-fill text-ink-2"
                : violations >= limit - 1
                  ? "bg-danger-soft text-danger"
                  : "bg-warning-soft text-warning",
            )}
          >
            <Flag className="size-3" />
            {violations} of {limit} warnings
          </span>
        ) : (
          <span
            className={clsx(
              "ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold",
              flags ? "bg-warning-soft text-warning" : "bg-fill text-ink-2",
            )}
          >
            <Flag className="size-3" />
            {flags} {flags === 1 ? "flag" : "flags"}
          </span>
        )}
      </div>
    </div>
  );
}

function SubmitSheet({ open, onClose, onSubmit, counts, questions, answers, visited, onGo, submitting }) {
  const pendingList = questions
    .map((q, i) => ({ i, status: statusOf(q, answers[q.id], visited.has(q.id)) }))
    .filter((x) => x.status !== "answered");
  const answered = counts.answered + counts.answered_marked;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Ready to submit?"
      description={
        answered === questions.length
          ? "You've answered every question. You can't change your answers after you submit."
          : `You've answered ${answered} of ${questions.length} questions. You can't change your answers after you submit.`
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Back to test
          </Button>
          <Button onClick={onSubmit} loading={submitting} data-autofocus>
            Submit test
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {STATUS_ORDER.map((key) => (
          <div key={key} className="rounded-2xl bg-fill px-4 py-3.5">
            <div className="flex items-center gap-2 text-[12.5px] text-ink-2">
              <span className={clsx("size-2.5 rounded-[4px]", STATUS[key].swatch)} />
              {STATUS[key].label}
            </div>
            <div className="mt-1 text-[26px] leading-none font-bold tracking-[-0.03em] tabular-nums">{counts[key]}</div>
          </div>
        ))}
      </div>
      {pendingList.length > 0 && (
        <div className="mt-6">
          <div className="text-[13px] font-semibold text-ink-2">Worth another look</div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {pendingList.map(({ i, status }) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  onGo(i);
                  onClose();
                }}
                className={clsx(
                  "relative grid size-10 place-items-center rounded-xl text-[14px] font-semibold tabular-nums transition-transform active:scale-95",
                  STATUS[status].tile,
                )}
                aria-label={`Go to question ${i + 1}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

function useWide(min) {
  const [wide, setWide] = useState(() => window.innerWidth >= min);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${min}px)`);
    const on = (e) => setWide(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [min]);
  return wide;
}

function Exam({ attempt, stream, onDone }) {
  const questions = attempt.questions;
  const rules = attempt.round.proctoring;
  const offset = useRef(new Date(attempt.server_time).getTime() - Date.now());
  const deadline = new Date(attempt.deadline_at).getTime();
  const totalTime = deadline - new Date(attempt.started_at).getTime();
  const [now, setNow] = useState(() => Date.now() + offset.current);
  const [answers, setAnswers] = useState(() => initialAnswers(attempt));
  /* Resuming opens on the first question still left to do, not back at the start. */
  const [current, setCurrent] = useState(() => {
    const i = questions.findIndex((q) => !isAnswered(q, answers[q.id]));
    return i < 0 ? 0 : i;
  });
  const [direction, setDirection] = useState(1);
  const [visited, setVisited] = useState(
    () =>
      new Set([questions[current]?.id, ...attempt.answers.filter((a) => a.visited).map((a) => a.question)]),
  );
  const [saving, setSaving] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState({});
  const [customRuns, setCustomRuns] = useState({});
  const splitBox = useRef(null);
  const [statementWidth, setStatementWidth] = useSplit("skillhire.split.statement", 42, 22, 70);
  const [submitting, setSubmitting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [filter, setFilter] = useState(null);
  const wide = useWide(1180);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const pending = useRef(new Map());
  const finishing = useRef(false);
  const video = useRef(null);

  const limit = attempt.round.violation_limit;
  // Proctoring reports from event handlers; these refs always point at this render's flush and exit.
  const flushRef = useRef(null);
  const endRef = useRef(null);
  const { flags, violations, fullscreenLost, faceStatus, shield } = useProctoring({
    attemptId: attempt.id,
    rules,
    active: !submitting,
    stream,
    video,
    limit,
    initialViolations: attempt.violations ?? 0,
    beforeFinal: () => flushRef.current?.(),
    onLimit: () => endRef.current?.(),
  });

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream]);

  /** Send every answer still waiting on its debounce. */
  const flush = useCallback(async () => {
    const queued = [...pending.current.values()];
    pending.current.clear();
    for (const p of queued) {
      window.clearTimeout(p.timer);
      await api.post(`/attempts/${attempt.id}/answer/`, p.body).catch(() => undefined);
    }
  }, [attempt.id]);

  const finish = useCallback(
    async (timedOut) => {
      if (finishing.current) return;
      finishing.current = true;
      setSubmitting(true);
      await flush();
      try {
        await api.post(`/attempts/${attempt.id}/submit/`);
      } catch {
        // The server already submitted it at time-out.
      }
      onDone(timedOut);
    },
    [attempt.id, flush, onDone],
  );

  // The server submitted the test at the violation limit: nothing left to send, just leave the room.
  const endByLimit = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    setSubmitting(true);
    onDone(false, true);
  }, [onDone]);
  useEffect(() => {
    flushRef.current = flush;
    endRef.current = endByLimit;
  });

  const save = useCallback(
    async (body) => {
      setSaving((s) => s + 1);
      try {
        await api.post(`/attempts/${attempt.id}/answer/`, body);
        setSaveError(false);
      } catch (e) {
        if (e instanceof ApiError && /time is up|already been submitted/i.test(e.message)) void finish(true);
        else {
          setSaveError(true);
          toast.error("Couldn't save your last answer. Check your connection.", { id: "save-error" });
        }
      } finally {
        setSaving((s) => s - 1);
      }
    },
    [attempt.id, finish],
  );

  const queueSave = (questionId, body) => {
    const existing = pending.current.get(questionId);
    if (existing) window.clearTimeout(existing.timer);
    const timer = window.setTimeout(() => {
      pending.current.delete(questionId);
      void save(body);
    }, 2000);
    pending.current.set(questionId, { timer, body });
  };

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now() + offset.current), 250);
    return () => window.clearInterval(t);
  }, []);
  const remaining = deadline - now;
  useEffect(() => {
    if (remaining <= 0) void finish(true);
  }, [remaining, finish]);
  const warned = useRef({ five: false, one: false });
  useEffect(() => {
    if (remaining < 5 * 60_000 && remaining > 60_000 && !warned.current.five) {
      warned.current.five = true;
      toast("5 minutes left", { description: "Your answers are saved as you go." });
    }
    if (remaining < 60_000 && remaining > 0 && !warned.current.one) {
      warned.current.one = true;
      toast.warning("1 minute left");
    }
  }, [remaining]);

  useEffect(() => {
    const guard = (e) => {
      if (finishing.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

  const go = useCallback(
    (index) => {
      const i = Math.max(0, Math.min(questions.length - 1, index));
      setDirection(i >= current ? 1 : -1);
      setCurrent(i);
      setPaletteOpen(false);
      const id = questions[i].id;
      if (!visited.has(id)) {
        void save({ question: id }); // remembers the visit, so a reload keeps the palette right
        setVisited((v) => new Set(v).add(id));
      }
    },
    [questions, current, visited, save],
  );

  useEffect(() => {
    const first = questions[current];
    if (first && !attempt.answers.some((a) => a.question === first.id && a.visited)) void save({ question: first.id });
    // only once, when the test opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const question = questions[current];
  const answer = answers[question?.id];
  const coding = question?.kind === "coding";

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUS_ORDER.map((k) => [k, 0]));
    for (const q of questions) c[statusOf(q, answers[q.id], visited.has(q.id))] += 1;
    return c;
  }, [questions, answers, visited]);
  const answeredCount = counts.answered + counts.answered_marked;

  const select = (ids) => {
    setAnswers((a) => ({ ...a, [question.id]: { ...a[question.id], selected: ids } }));
    void save({ question: question.id, selected_options: ids });
  };

  const toggleMark = useCallback(() => {
    const id = question.id;
    const marked = !answers[id].marked;
    setAnswers((a) => ({ ...a, [id]: { ...a[id], marked } }));
    void save({ question: id, marked });
  }, [question, answers, save]);

  const setCode = (code) => {
    const lang = answer.language;
    setAnswers((a) => ({
      ...a,
      [question.id]: { ...a[question.id], codes: { ...a[question.id].codes, [lang]: code } },
    }));
    queueSave(question.id, { question: question.id, code, language: lang });
  };

  const setLanguage = (lang) => {
    const code = answer.codes[lang] ?? starterFor(question, lang);
    setAnswers((a) => ({ ...a, [question.id]: { ...a[question.id], language: lang } }));
    queueSave(question.id, { question: question.id, code, language: lang });
  };

  const run = async (customInput) => {
    setRunning(true);
    const body = { question: question.id, language: answer.language, code: answer.codes[answer.language] ?? "" };
    if (customInput !== undefined) body.custom_input = customInput;
    const queued = pending.current.get(question.id);
    if (queued) window.clearTimeout(queued.timer);
    pending.current.delete(question.id); // the run endpoint saves the code too
    try {
      const res = await api.post(`/attempts/${attempt.id}/run/`, body);
      if (res.custom) setCustomRuns((c) => ({ ...c, [question.id]: res.custom }));
      if (res.results) setResults((r) => ({ ...r, [question.id]: res.results }));
    } catch (e) {
      if (e instanceof ApiError && /already been submitted|time is up/i.test(e.message)) void finish(true);
      else toast.error(errorMessage(e));
    } finally {
      setRunning(false);
    }
  };

  /* Keyboard: arrows move, letters or numbers answer, M marks. Never while typing in the editor. */
  useEffect(() => {
    const onKey = (e) => {
      if (reviewing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable], .monaco-editor")) return;
      if (e.key === "ArrowRight") return go(current + 1);
      if (e.key === "ArrowLeft") return go(current - 1);
      if (coding) return;
      if (e.key.toLowerCase() === "m") return toggleMark();
      const k = e.key.toUpperCase();
      let i = LETTERS.indexOf(k);
      if (i < 0 && /^[1-9]$/.test(e.key)) i = Number(e.key) - 1;
      const option = question?.options?.[i];
      if (!option) return;
      e.preventDefault();
      if (question.multiple)
        select(
          answer.selected.includes(option.id)
            ? answer.selected.filter((s) => s !== option.id)
            : [...answer.selected, option.id],
        );
      else select([option.id]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const last = current === questions.length - 1;
  const palette = (heading) => (
    <Palette
      heading={heading}
      questions={questions}
      answers={answers}
      visited={visited}
      current={current}
      onGo={go}
      filter={filter}
      onFilter={setFilter}
      counts={counts}
    />
  );
  const docked = wide && !coding;

  return (
    <div className="flex h-dvh select-none flex-col bg-canvas">
      {rules.screenshots && <Watermark attemptId={attempt.id} />}
      <header className="glass relative z-20 flex h-16 shrink-0 items-center gap-3 px-4 shadow-[0_1px_0_var(--hairline)] sm:px-5">
        <LogoMark size={34} />
        <div className="min-w-0">
          <div className="truncate text-[15px] leading-5 font-semibold tracking-[-0.015em]">{attempt.round.title}</div>
          <div className="truncate text-[12.5px] text-ink-2">
            {attempt.company_name} · {attempt.job_title}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2.5 sm:gap-3">
          <span className="hidden md:block">
            <SaveState saving={saving > 0} error={saveError} />
          </span>
          <ClockPill remaining={remaining} total={totalTime} />
          {!docked && (
            <Button
              variant="secondary"
              size="md"
              icon={<LayoutGrid className="size-4" />}
              onClick={() => setPaletteOpen(true)}
              className="max-sm:!hidden"
            >
              Questions
            </Button>
          )}
          <Button onClick={() => setReviewing(true)} loading={submitting}>
            Submit
          </Button>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-transparent">
          <motion.div
            className="h-full bg-gradient-to-r from-[#2997ff] via-[#5e5ce6] to-[#bf5af2]"
            initial={false}
            animate={{ width: `${(answeredCount / Math.max(1, questions.length)) * 100}%` }}
            transition={{ type: "spring", bounce: 0, duration: 0.5 }}
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          {question && coding ? (
            <div
              ref={splitBox}
              style={{ "--statement": `${statementWidth}%` }}
              className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden"
            >
              <div className="min-h-0 shrink-0 border-b border-hairline lg:w-[var(--statement)] lg:border-b-0">
                <StatementPane question={question} index={current} total={questions.length} />
              </div>
              <SplitHandle
                vertical
                label="Resize the problem and the editor"
                value={statementWidth}
                onChange={setStatementWidth}
                reset={42}
                min={22}
                max={70}
                container={splitBox}
                className="hidden lg:flex"
              />
              <div className="h-[640px] min-w-0 shrink-0 lg:h-auto lg:min-h-0 lg:flex-1">
                <EditorPane
                  question={question}
                  language={answer.language}
                  code={answer.codes[answer.language] ?? ""}
                  labels={attempt.language_labels}
                  onLanguage={setLanguage}
                  onCode={setCode}
                  onRun={run}
                  running={running}
                  results={results[question.id] ?? null}
                  custom={customRuns[question.id] ?? null}
                  saving={saving > 0}
                />
              </div>
            </div>
          ) : question ? (
            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto scrollbar-thin">
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <McqView
                  key={question.id}
                  question={question}
                  index={current}
                  total={questions.length}
                  answer={answer}
                  direction={direction}
                  onSelect={select}
                  onMark={toggleMark}
                  onClear={() => select([])}
                />
              </AnimatePresence>
            </div>
          ) : null}

          <footer className="glass flex h-[72px] shrink-0 items-center gap-2 px-3 shadow-[0_-1px_0_var(--hairline)] sm:gap-3 sm:px-6">
            <Button
              variant="secondary"
              icon={<ArrowLeft className="size-4" />}
              disabled={current === 0}
              onClick={() => go(current - 1)}
            >
              <span className="hidden sm:inline">Previous</span>
            </Button>
            {coding && (
              <Button
                variant="ghost"
                onClick={toggleMark}
                icon={<Bookmark className={clsx("size-4", answer?.marked && "fill-current text-violet")} />}
              >
                <span className="hidden sm:inline">{answer?.marked ? "Marked" : "Mark for review"}</span>
              </Button>
            )}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className={clsx(
                "mx-auto flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[14px] font-medium whitespace-nowrap text-ink-2 tabular-nums transition-colors hover:bg-fill sm:px-4",
                docked && "pointer-events-none",
              )}
            >
              {!docked && <LayoutGrid className="size-4" />}
              <span>
                <b className="text-ink">{current + 1}</b> / {questions.length}
              </span>
              {docked && !coding && (
                <span className="ml-3 hidden items-center gap-1.5 text-[12px] text-ink-3 xl:flex">
                  <span className="kbd">←</span>
                  <span className="kbd">→</span> move
                  <span className="kbd ml-2">A</span>–<span className="kbd">D</span> answer
                  <span className="kbd ml-2">M</span> mark
                </span>
              )}
            </button>
            {last ? (
              <Button onClick={() => setReviewing(true)} iconRight={<CheckCircle2 className="size-4" />} className="shrink-0">
                <span className="sm:hidden">Review</span>
                <span className="hidden sm:inline">Review & submit</span>
              </Button>
            ) : (
              <Button iconRight={<ArrowRight className="size-4" />} onClick={() => go(current + 1)} className="shrink-0">
                <span className="sm:hidden">Next</span>
                <span className="hidden sm:inline">{coding ? "Next problem" : "Save & next"}</span>
              </Button>
            )}
          </footer>
        </main>

        {docked && (
          <aside className="flex w-[340px] shrink-0 flex-col gap-4 overflow-y-auto border-l border-hairline bg-surface-2 p-5 scrollbar-thin [overscroll-behavior:contain]">
            <div className="rounded-[22px] bg-surface p-5 shadow-card">{palette(true)}</div>
            <ProctorCard
              stream={stream}
              faceStatus={faceStatus}
              flags={flags}
              rules={rules}
              violations={violations}
              limit={limit}
            />
          </aside>
        )}
      </div>

      {/* One persistent video drives snapshots and face detection; it shows as a corner preview when the palette isn't docked. */}
      {rules.webcam && stream && (
        <CameraPreview
          video={video}
          hidden={docked}
          status={(FACE[faceStatus] ?? FACE.off).dot}
          label={faceStatus === "missing" ? "No face" : faceStatus === "multiple" ? "2+ faces" : "Live"}
        />
      )}

      <Modal
        open={paletteOpen && !docked}
        onClose={() => setPaletteOpen(false)}
        side
        size="sm"
        title="Question palette"
        description={`${answeredCount} of ${questions.length} answered`}
      >
        <div className="mx-auto max-w-sm py-2">
          {palette(false)}
          <div className="mt-6">
            <ProctorCard
              stream={null}
              faceStatus={faceStatus}
              flags={flags}
              rules={{ ...rules, webcam: false }}
              violations={violations}
              limit={limit}
            />
          </div>
        </div>
      </Modal>

      <SubmitSheet
        open={reviewing}
        onClose={() => setReviewing(false)}
        onSubmit={() => void finish(false)}
        counts={counts}
        questions={questions}
        answers={answers}
        visited={visited}
        onGo={go}
        submitting={submitting}
      />

      <AnimatePresence>
        {shield && !submitting && <Shield reason={shield} />}
      </AnimatePresence>

      <AnimatePresence>
        {fullscreenLost && rules.fullscreen && !submitting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] grid place-items-center bg-canvas/85 p-6 backdrop-blur-2xl"
          >
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="card max-w-md p-8 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-warning-soft text-warning">
                <Expand className="size-6" />
              </span>
              <h2 className="text-title-2 mt-5">Return to full screen</h2>
              <p className="mt-2 text-[15px] text-ink-2">
                This test must stay in full screen. Leaving it has been recorded. The timer is still running.
              </p>
              <Button size="lg" className="mt-6 w-full" onClick={() => void enterFullscreen()}>
                Continue in full screen
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ screenshot shield */

const escapeXml = (text) =>
  text.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]);

/** The candidate's name and email, faint and tiled across the test, so a photo of the screen names its source. */
function Watermark({ attemptId }) {
  const user = useUser();
  const tile = useMemo(() => {
    const line = escapeXml(`${user.full_name} · ${user.email}`);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220">` +
      `<g transform="rotate(-22 210 110)" fill="rgb(128 128 128 / 0.11)" font-family="system-ui, sans-serif" ` +
      `font-size="14" font-weight="600" text-anchor="middle">` +
      `<text x="210" y="104">${line}</text>` +
      `<text x="210" y="126" font-size="12" font-weight="500">SkillHire · attempt ${attemptId}</text></g></svg>`;
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }, [user.full_name, user.email, attemptId]);
  return <div aria-hidden className="pointer-events-none fixed inset-0 z-40" style={{ backgroundImage: tile }} />;
}

/** Covers the test the instant focus leaves or a screenshot shortcut fires. It appears without a fade,
 *  since a fade would leave the questions readable for a few frames. */
function Shield({ reason }) {
  const capture = reason === "capture";
  return (
    <motion.div
      initial={false}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      className="fixed inset-0 z-[96] grid place-items-center bg-canvas p-6"
    >
      <div className="max-w-sm text-center">
        <span
          className={clsx(
            "mx-auto grid size-14 place-items-center rounded-2xl",
            capture ? "bg-danger-soft text-danger" : "bg-fill text-ink-2",
          )}
        >
          {capture ? <CameraOff className="size-6" /> : <EyeOff className="size-6" />}
        </span>
        <h2 className="text-title-2 mt-5">{capture ? "No screenshots" : "Test hidden"}</h2>
        <p className="mt-2 text-[15px] text-ink-2">
          {capture
            ? "Screenshots aren't allowed during this test. This has been recorded."
            : "The questions are hidden while another window has focus. Click here to carry on. The timer is still running."}
        </p>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ done */

function Done({ applicationId, timedOut, already, autoSubmitted }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md text-center">
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.1 }}
          className={clsx(
            "mx-auto grid size-20 place-items-center rounded-full",
            autoSubmitted ? "bg-warning-soft text-warning" : "bg-success text-white",
          )}
        >
          {autoSubmitted ? <Flag className="size-9" /> : <CheckCircle2 className="size-10" />}
        </motion.span>
        <h1 className="text-title-1 mt-8">
          {already ? (
            "Already submitted"
          ) : autoSubmitted ? (
            "Submitted automatically"
          ) : timedOut ? (
            "Time's up — you're done"
          ) : (
            <>
              Test <Scribble delay={0.5}>submitted</Scribble>
            </>
          )}
        </h1>
        <p className="mt-3 text-[17px] text-ink-2">
          {autoSubmitted
            ? "You reached this test's limit for rule violations, so it was submitted with the answers you'd given. "
            : timedOut
              ? "We saved and submitted everything you answered. "
              : "Your responses have been submitted. "}
          Results are shared once the round closes and the team has reviewed everyone's work.
        </p>
        <ButtonLink to={`/applications/${applicationId}`} size="lg" className="mt-8">
          Back to my application
        </ButtonLink>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export default function CandidateTakeTest() {
  const { applicationId = "", roundId = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [attempt, setAttempt] = useState(null);
  const [stream, setStream] = useState(null);
  const [done, setDone] = useState(null);

  const query = useQuery({
    queryKey: ["candidate", "application", Number(applicationId)],
    queryFn: () => api.get(`/applications/${applicationId}/`),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const round = useMemo(() => query.data?.rounds.find((r) => r.id === Number(roundId)), [query.data, roundId]);
  useTitle(round ? round.title : "Assessment");

  useEffect(() => () => stopMedia(stream), [stream]);

  const onDone = useCallback(
    (timedOut, autoSubmitted = false) => {
      stopMedia(stream);
      void exitFullscreen();
      qc.invalidateQueries({ queryKey: ["candidate"] });
      setDone({ timedOut, autoSubmitted });
    },
    [stream, qc],
  );

  if (query.isPending) return <PreCheckSkeleton />;
  if (!query.data || !round || !isAssessment(round)) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          title="Test not found"
          body="This round isn't available for you."
          action={<Button onClick={() => navigate("/applications")}>Back to applications</Button>}
        />
      </div>
    );
  }
  if (done) return <Done applicationId={query.data.id} timedOut={done.timedOut} autoSubmitted={done.autoSubmitted} />;
  if (!attempt && round.attempt && round.attempt.status !== "in_progress")
    return <Done applicationId={query.data.id} already />;

  if (attempt) {
    if (attempt.status !== "in_progress" || attempt.questions.length === 0)
      return <Done applicationId={query.data.id} timedOut autoSubmitted={attempt.auto_submitted} />;
    return <Exam attempt={attempt} stream={stream} onDone={onDone} />;
  }
  return (
    <PreCheck
      application={query.data}
      round={round}
      onStarted={(a, s) => {
        setStream(s);
        setAttempt(a);
      }}
    />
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
 * The pre-test check before the round loads, in the page's own wrappers. The rules card's heading, the rule every
 * test has and the consent line are real; the round, its proctoring rules and the device checks shimmer.
 */
function PreCheckSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="min-h-dvh bg-canvas">
      <FocusHeader icon={<ShieldCheck className="text-success" />} label="Secure assessment" />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 shrink-0 !rounded-[28%]" />
            <div className="min-w-0 flex-1">
              <Line box="h-[21px]" bar="h-2.5" className="w-48" />
              <Line
                box="h-[clamp(1.925rem,3.3vw,2.75rem)]"
                bar="h-[clamp(1.25rem,2.15vw,1.8rem)] !rounded-xl"
                className="w-[min(18rem,100%)]"
              />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-[6.5rem] !rounded-full" />
            <Skeleton className="h-6 w-[6.75rem] !rounded-full" />
          </div>
          <Card className="mt-6 p-6">
            <h2 className="text-headline flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" />
              Test rules
            </h2>
            <ul className="mt-4 space-y-3.5">
              {["w-4/5", "w-3/5", "w-2/3", "w-3/4"].map((w) => (
                <li key={w} className="flex items-start gap-3.5">
                  <Skeleton className="size-8 shrink-0 !rounded-[10px]" />
                  <div className="min-w-0 flex-1 pt-1">
                    <Line box="h-[21px]" bar="h-2.5" className={w} />
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-3.5 text-[14.5px] text-ink-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-fill text-ink-2 [&_svg]:size-4">
                  <Timer />
                </span>
                <span className="pt-1">
                  The timer can't be paused. Your answers are submitted automatically when time is up.
                </span>
              </li>
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <Skeleton className="aspect-[4/3] !rounded-card" />
          <Card className="divide-y divide-hairline px-5 py-2">
            {["w-16", "w-24", "w-20"].map((w) => (
              <div key={w} className="flex items-start gap-3 py-3">
                <Skeleton className="mt-0.5 size-9 shrink-0 !rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Line box="h-[22px]" bar="h-[11px]" className={w} />
                  <Line box="h-[19px]" bar="h-[9px]" className="w-[min(13rem,100%)]" />
                </div>
              </div>
            ))}
          </Card>
          <Card className="p-5">
            <Checkbox
              className="pointer-events-none"
              checked={false}
              onChange={() => {}}
              label="I agree to the test rules"
              description="I'll work alone, and I understand that the activity above is recorded and shared with the hiring team."
            />
            <Skeleton className="mt-5 h-12 !rounded-full" />
          </Card>
        </aside>
      </div>
    </div>
  );
}
