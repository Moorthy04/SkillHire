import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardX,
  Expand,
  Eye,
  Flag,
  Mic,
  MonitorX,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { EditorPane, StatementPane } from "@/components/candidate/CodePane";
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
import { LogoMark } from "@/components/layout/Logo";
import { Badge, Button, ButtonLink, Card, Checkbox, EmptyState, PageSpinner, useConfirm } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { ROUND_TYPE } from "@/lib/format";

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

function rulesFor(p) {
  const rules = [];
  if (p.fullscreen)
    rules.push({ icon: <Expand />, text: "The test runs in full screen. Leaving full screen is recorded." });
  if (p.tab_switch) rules.push({ icon: <MonitorX />, text: "Switching tabs or windows is recorded." });
  if (p.copy_paste) rules.push({ icon: <ClipboardX />, text: "Copy, paste and right-click are turned off." });
  if (p.webcam)
    rules.push({
      icon: <Camera />,
      text: "Your webcam stays on. Snapshots are taken and shared with the hiring team.",
    });
  if (p.microphone) rules.push({ icon: <Mic />, text: "Your microphone listens for voices and background noise." });
  rules.push({
    icon: <Timer />,
    text: "The timer can't be paused. Your answers are submitted automatically when time is up.",
  });
  return rules;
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
      <header className="flex h-16 items-center gap-3 border-b border-hairline px-6">
        <LogoMark />
        <span className="text-[15px] font-semibold">SkillHire Assessment</span>
        <Link to={`/applications/${application.id}`} className="ml-auto text-[14px] text-accent hover:underline">
          Exit
        </Link>
      </header>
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
            <ul className="mt-3 space-y-3">
              {rulesFor(rules).map((r) => (
                <li
                  key={r.text}
                  className="flex items-start gap-3 text-[14px] text-ink-2 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-3"
                >
                  {r.icon}
                  {r.text}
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
      for (const lang of q.languages) codes[lang] = q.starter_code?.[lang] ?? "";
      if (a?.code && a.language) codes[a.language] = a.code;
      return [q.id, { selected: a?.selected_options ?? [], codes, language }];
    }),
  );
}

function isAnswered(q, a) {
  if (!a) return false;
  if (q.kind !== "coding") return a.selected.length > 0;
  const code = a.codes[a.language] ?? "";
  return code.trim() !== "" && code.trim() !== (q.starter_code?.[a.language] ?? "").trim();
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

function McqView({ question, index, total, answer, onSelect }) {
  const toggle = (id) => {
    if (question.multiple)
      onSelect(answer.selected.includes(id) ? answer.selected.filter((s) => s !== id) : [...answer.selected, id]);
    else onSelect([id]);
  };
  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
      className="mx-auto w-full max-w-3xl px-6 py-10"
    >
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
        <span>
          Question {index + 1} of {total}
        </span>
        <Badge tone="accent">+{Number(question.marks)}</Badge>
        {Number(question.negative_marks) > 0 && (
          <Badge tone="danger">−{Number(question.negative_marks)} if wrong</Badge>
        )}
        {question.multiple && <Badge tone="violet">Select all that apply</Badge>}
      </div>
      {question.title && <h2 className="text-title-3 mt-4">{question.title}</h2>}
      <p className="mt-4 whitespace-pre-wrap text-[19px] leading-[1.55] tracking-[-0.012em]">{question.body}</p>
      <div className="mt-8 space-y-3" role={question.multiple ? "group" : "radiogroup"}>
        {question.options.map((option, i) => {
          const on = answer.selected.includes(option.id);
          return (
            <motion.button
              key={option.id}
              type="button"
              role={question.multiple ? "checkbox" : "radio"}
              aria-checked={on}
              whileTap={{ scale: 0.99 }}
              onClick={() => toggle(option.id)}
              className={clsx(
                "flex w-full items-center gap-4 rounded-2xl border px-5 py-4 text-left text-[16px] transition-[background-color,border-color,box-shadow] duration-150 focus-ring",
                on
                  ? "border-accent bg-accent-soft shadow-[0_0_0_1px_var(--accent)]"
                  : "border-hairline bg-surface hover:border-ink-3",
              )}
            >
              <span
                className={clsx(
                  "grid size-8 shrink-0 place-items-center text-[13px] font-semibold transition-colors",
                  question.multiple ? "rounded-lg" : "rounded-full",
                  on ? "bg-accent text-white" : "bg-fill text-ink-2",
                )}
              >
                {on ? <Check className="size-4" strokeWidth={3} /> : LETTERS[i]}
              </span>
              <span className="whitespace-pre-wrap">{option.text}</span>
            </motion.button>
          );
        })}
      </div>
      {answer.selected.length > 0 && (
        <button type="button" onClick={() => onSelect([])} className="mt-4 text-[14px] text-ink-2 hover:text-ink">
          Clear selection
        </button>
      )}
    </motion.div>
  );
}

function Exam({ attempt, stream, onDone }) {
  const confirm = useConfirm();
  const questions = attempt.questions;
  const rules = attempt.round.proctoring;
  const offset = useRef(new Date(attempt.server_time).getTime() - Date.now());
  const deadline = new Date(attempt.deadline_at).getTime();
  const [now, setNow] = useState(() => Date.now() + offset.current);
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState(() => new Set([questions[0]?.id]));
  const [answers, setAnswers] = useState(() => initialAnswers(attempt));
  const [saving, setSaving] = useState(0);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState({});
  const [customRuns, setCustomRuns] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(new Map());
  const finishing = useRef(false);
  const video = useRef(null);

  const { flags, fullscreenLost, faceStatus } = useProctoring({
    attemptId: attempt.id,
    rules,
    active: !submitting,
    stream,
    video,
  });

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream]);

  const finish = useCallback(
    async (timedOut) => {
      if (finishing.current) return;
      finishing.current = true;
      setSubmitting(true);
      const queued = [...pending.current.values()];
      pending.current.clear();
      for (const p of queued) {
        window.clearTimeout(p.timer);
        await api.post(`/attempts/${attempt.id}/answer/`, p.body).catch(() => undefined);
      }
      try {
        await api.post(`/attempts/${attempt.id}/submit/`);
      } catch {
        // The server already submitted it at time-out.
      }
      onDone(timedOut);
    },
    [attempt.id, onDone],
  );

  const save = useCallback(
    async (body) => {
      setSaving((s) => s + 1);
      try {
        await api.post(`/attempts/${attempt.id}/answer/`, body);
      } catch (e) {
        if (e instanceof ApiError && /time is up|already been submitted/i.test(e.message)) void finish(true);
        else toast.error("Couldn't save your last answer. Check your connection.", { id: "save-error" });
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

  const go = (index) => {
    const i = Math.max(0, Math.min(questions.length - 1, index));
    setCurrent(i);
    setVisited((v) => new Set(v).add(questions[i].id));
  };

  const question = questions[current];
  const answer = answers[question?.id];
  const answeredCount = questions.filter((q) => isAnswered(q, answers[q.id])).length;

  const select = (ids) => {
    setAnswers((a) => ({ ...a, [question.id]: { ...a[question.id], selected: ids } }));
    void save({ question: question.id, selected_options: ids });
  };

  const setCode = (code) => {
    const lang = answer.language;
    setAnswers((a) => ({
      ...a,
      [question.id]: { ...a[question.id], codes: { ...a[question.id].codes, [lang]: code } },
    }));
    queueSave(question.id, { question: question.id, code, language: lang });
  };

  const setLanguage = (lang) => {
    const code = answer.codes[lang] ?? "";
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

  const submit = async () => {
    const unanswered = questions.length - answeredCount;
    const ok = await confirm({
      title: "Submit your test?",
      body: unanswered
        ? `You haven't answered ${unanswered} of ${questions.length} questions. You can't change your answers after submitting.`
        : "You've answered every question. You can't change your answers after submitting.",
      confirm: "Submit test",
    });
    if (ok) void finish(false);
  };

  const urgent = remaining < 5 * 60_000;
  const coding = question?.kind === "coding";

  return (
    <div className="flex h-dvh select-none flex-col bg-canvas">
      <header className="glass z-20 flex h-14 shrink-0 items-center gap-4 border-b border-hairline px-4">
        <LogoMark size={24} />
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold leading-4">{attempt.round.title}</div>
          <div className="truncate text-[12px] text-ink-2">{attempt.company_name}</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {flags > 0 && (
            <span className="hidden items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-[12px] font-medium text-warning sm:flex">
              <Flag className="size-3.5" />
              {flags} flagged
            </span>
          )}
          <span className="hidden text-[12px] text-ink-3 sm:block">
            {saving > 0 ? "Saving…" : `${answeredCount}/${questions.length} answered`}
          </span>
          <motion.span
            animate={remaining < 60_000 ? { scale: [1, 1.05, 1] } : { scale: 1 }}
            transition={remaining < 60_000 ? { repeat: Infinity, duration: 1 } : undefined}
            className={clsx(
              "flex h-9 items-center gap-1.5 rounded-full px-4 font-mono text-[15px] font-semibold tabular-nums",
              urgent ? "bg-danger-soft text-danger" : "bg-fill",
            )}
          >
            <Timer className="size-4" />
            {formatClock(remaining)}
          </motion.span>
          <Button size="sm" onClick={submit} loading={submitting}>
            Submit
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Questions"
          className="hidden w-[84px] shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-hairline py-4 scrollbar-thin md:flex"
        >
          {questions.map((q, i) => {
            const done = isAnswered(q, answers[q.id]);
            const seen = visited.has(q.id);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => go(i)}
                aria-current={i === current}
                aria-label={`Question ${i + 1}${done ? ", answered" : ""}`}
                className={clsx(
                  "grid size-11 shrink-0 place-items-center rounded-xl text-[14px] font-semibold tabular-nums transition-all",
                  done
                    ? "bg-accent text-white"
                    : seen
                      ? "bg-warning-soft text-warning"
                      : "bg-fill text-ink-2 hover:bg-fill-2",
                  i === current && "ring-2 ring-ink ring-offset-2 ring-offset-canvas",
                )}
              >
                {i + 1}
              </button>
            );
          })}
          <div className="mt-auto space-y-1.5 pt-4 text-[10px] text-ink-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm bg-accent" />
              Done
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm bg-warning" />
              Seen
            </div>
          </div>
        </nav>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex gap-2 overflow-x-auto border-b border-hairline px-4 py-2 md:hidden">
            {questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => go(i)}
                className={clsx(
                  "grid size-9 shrink-0 place-items-center rounded-lg text-[13px] font-semibold",
                  isAnswered(q, answers[q.id]) ? "bg-accent text-white" : "bg-fill text-ink-2",
                  i === current && "ring-2 ring-ink",
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>

          {question && coding ? (
            <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:overflow-hidden">
              <div className="min-h-0 border-b border-hairline lg:border-r lg:border-b-0">
                <StatementPane question={question} index={current} total={questions.length} />
              </div>
              <div className="h-[640px] lg:h-auto lg:min-h-0">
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
            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
              <AnimatePresence mode="wait">
                <McqView
                  key={question.id}
                  question={question}
                  index={current}
                  total={questions.length}
                  answer={answer}
                  onSelect={select}
                />
              </AnimatePresence>
            </div>
          ) : null}

          <footer className="flex h-16 shrink-0 items-center justify-between border-t border-hairline px-4 sm:px-6">
            <Button
              variant="secondary"
              icon={<ArrowLeft className="size-4" />}
              disabled={current === 0}
              onClick={() => go(current - 1)}
            >
              Previous
            </Button>
            <span className="text-[13px] text-ink-2">
              {current + 1} / {questions.length}
            </span>
            {current < questions.length - 1 ? (
              <Button iconRight={<ArrowRight className="size-4" />} onClick={() => go(current + 1)}>
                Next
              </Button>
            ) : (
              <Button onClick={submit} loading={submitting}>
                Review & submit
              </Button>
            )}
          </footer>
        </main>
      </div>

      {rules.webcam && stream && (
        <div className="fixed bottom-20 right-4 z-30 w-40 overflow-hidden rounded-2xl bg-black shadow-float ring-1 ring-white/10">
          <video ref={video} autoPlay muted playsInline className="aspect-[4/3] w-full -scale-x-100 object-cover" />
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            <span
              className={clsx(
                "size-1.5 rounded-full",
                faceStatus === "ok"
                  ? "bg-[#30d158]"
                  : faceStatus === "multiple"
                    ? "bg-[#ff453a]"
                    : faceStatus === "missing"
                      ? "bg-[#ff9f0a]"
                      : "bg-white/60",
              )}
            />
            <Eye className="size-3" />
            {faceStatus === "missing" ? "No face" : faceStatus === "multiple" ? "2+ faces" : "Live"}
          </span>
        </div>
      )}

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

/* ------------------------------------------------------------------ done */

function Done({ applicationId, timedOut, already }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-md text-center">
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.1 }}
          className="mx-auto grid size-20 place-items-center rounded-full bg-success text-white"
        >
          <CheckCircle2 className="size-10" />
        </motion.span>
        <h1 className="text-title-1 mt-8">
          {already ? "Already submitted" : timedOut ? "Time's up — you're done" : "Test submitted"}
        </h1>
        <p className="mt-3 text-[17px] text-ink-2">
          {timedOut ? "We saved and submitted everything you answered. " : "Your responses have been submitted. "}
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
    (timedOut) => {
      stopMedia(stream);
      void exitFullscreen();
      qc.invalidateQueries({ queryKey: ["candidate"] });
      setDone({ timedOut });
    },
    [stream, qc],
  );

  if (query.isPending) return <PageSpinner />;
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
  if (done) return <Done applicationId={query.data.id} timedOut={done.timedOut} />;
  if (!attempt && round.attempt && round.attempt.status !== "in_progress")
    return <Done applicationId={query.data.id} already />;

  if (attempt) {
    if (attempt.status !== "in_progress" || attempt.questions.length === 0)
      return <Done applicationId={query.data.id} timedOut />;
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
