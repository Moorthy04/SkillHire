import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AlertCircle,
  AppWindow,
  BarChart3,
  Camera,
  CameraOff,
  Check,
  ClipboardX,
  Lock,
  Maximize,
  Mic,
  Plus,
  Shuffle,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router";

import { QuestionBuilder } from "@/components/hr-jobs/QuestionBuilder";
import { DEFAULT_RUBRIC, FormatGlyph, FORMATS } from "@/components/hr-jobs/rounds";
import { Breadcrumbs, describeCutoff, RoundStatusBadge } from "@/components/hr-jobs/shared";
import { useTitle } from "@/components/domain";
import { DeadlineChips } from "@/components/hr/DeadlineChips";
import {
  ButtonLink,
  Card,
  EmptyState,
  IconButton,
  Input,
  Segmented,
  Select,
  Switch,
  Textarea,
  Skeleton,
  FieldShell,
} from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { fromLocalInput, ROUND_TYPE, timeOfDay, toLocalInput } from "@/lib/format";

const PROCTORING = [
  { key: "fullscreen", label: "Full screen", description: "Leaving full screen is flagged.", icon: <Maximize /> },
  {
    key: "tab_switch",
    label: "Tab and window switches",
    description: "Each switch away is flagged.",
    icon: <AppWindow />,
  },
  { key: "copy_paste", label: "Block copy and paste", description: "Attempts are blocked and flagged.", icon: <ClipboardX /> },
  {
    key: "screenshots",
    label: "Screenshot shield",
    description: "Hides the test on capture and focus loss, and watermarks it.",
    icon: <CameraOff />,
  },
  { key: "webcam", label: "Webcam", description: "Snapshots and face checks.", icon: <Camera /> },
  { key: "microphone", label: "Microphone", description: "Background voices are flagged.", icon: <Mic /> },
];

const VIOLATION_LIMITS = [
  { value: "off", label: "Never, just log violations" },
  { value: "1", label: "On the first violation" },
  ...[2, 3, 5, 10].map((n) => ({ value: String(n), label: `After ${n} violations` })),
];

const CRITERIA = [
  "Problem solving",
  "Communication",
  "Code quality",
  "Role knowledge",
  "System design",
  "Ownership",
  "Culture add",
];

const FIELDS = [
  "title",
  "round_type",
  "duration_minutes",
  "opens_at",
  "closes_at",
  "entry_grace_minutes",
  "violation_limit",
  "cutoff_value",
  "rubric",
  "instructions",
  "interviewer_guide",
];

function toSettings(r) {
  return {
    title: r.title,
    round_type: r.round_type,
    instructions: r.instructions,
    interviewer_guide: r.interviewer_guide ?? "",
    duration_minutes: String(r.duration_minutes),
    schedule_mode: r.schedule_mode,
    opens_at: toLocalInput(r.opens_at),
    closes_at: toLocalInput(r.closes_at),
    entry_grace_minutes: String(r.entry_grace_minutes),
    cutoff_type: r.cutoff_type,
    cutoff_value: String(Number(r.cutoff_value)),
    proctoring: r.proctoring,
    violation_limit: r.violation_limit === null ? "off" : String(r.violation_limit),
    shuffle_questions: r.shuffle_questions,
    rubric: r.rubric.map((c, i) => ({ ...c, key: i })),
  };
}

/** "Doors close at 9:30 AM." once a start time is set. */
function entryHint({ opens_at, entry_grace_minutes }) {
  const minutes = Number(entry_grace_minutes);
  if (!opens_at || !minutes) return "How long after the start candidates can still begin.";
  return `Doors close at ${timeOfDay(new Date(opens_at).getTime() + minutes * 60_000)}.`;
}

function toPayload(s, locked) {
  if (locked) {
    return {
      closes_at: fromLocalInput(s.closes_at),
      interviewer_guide: s.interviewer_guide,
      ...(s.schedule_mode === "fixed" && { entry_grace_minutes: Number(s.entry_grace_minutes) || 0 }),
    };
  }
  return {
    title: s.title.trim(),
    round_type: s.round_type,
    instructions: s.instructions,
    interviewer_guide: s.interviewer_guide,
    duration_minutes: Number(s.duration_minutes) || 0,
    schedule_mode: s.schedule_mode,
    opens_at: fromLocalInput(s.opens_at),
    closes_at: fromLocalInput(s.closes_at),
    entry_grace_minutes: Number(s.entry_grace_minutes) || 0,
    cutoff_type: s.cutoff_type,
    cutoff_value: s.cutoff_value || "0",
    proctoring: s.proctoring,
    violation_limit: s.violation_limit === "off" ? null : Number(s.violation_limit),
    shuffle_questions: s.shuffle_questions,
    rubric: s.rubric.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), max: Number(c.max) || 0 })),
  };
}

/** Saves the round's settings a moment after each change, like a document. */
function useAutosave(roundId, settings, locked) {
  const qc = useQueryClient();
  const [state, setState] = useState("idle");
  const [errors, setErrors] = useState({});
  const saved = useRef(null);
  const latest = useRef(null);

  const persist = useCallback(
    async (payload, json) => {
      setState("saving");
      try {
        await api.patch(`/hr/rounds/${roundId}/`, payload);
        saved.current = json;
        if (latest.current === json) {
          setErrors({});
          setState("saved");
        }
        qc.invalidateQueries({ queryKey: ["hr", "rounds"] });
        qc.invalidateQueries({ queryKey: ["hr", "jobs"] });
      } catch (e) {
        if (e instanceof ApiError) {
          setErrors(Object.fromEntries(FIELDS.map((k) => [k, e.fieldError(k)]).filter(([, v]) => v)));
        }
        setState("error");
      }
    },
    [roundId, qc],
  );

  useEffect(() => {
    if (!settings) return;
    const payload = toPayload(settings, locked);
    const json = JSON.stringify(payload);
    latest.current = json;
    if (saved.current === null) {
      saved.current = json;
      return;
    }
    if (json === saved.current) return;
    setState("pending");
    const timer = window.setTimeout(() => persist(payload, json), 700);
    return () => window.clearTimeout(timer);
  }, [settings, locked, persist]);

  // Leaving within the debounce window still saves.
  useEffect(
    () => () => {
      if (latest.current && saved.current !== null && latest.current !== saved.current) {
        api.patch(`/hr/rounds/${roundId}/`, JSON.parse(latest.current)).then(
          () => qc.invalidateQueries({ queryKey: ["hr", "rounds"] }),
          () => {},
        );
      }
    },
    [roundId, qc],
  );

  useEffect(() => {
    if (state !== "pending" && state !== "saving") return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  return { state, errors, clear: (key) => setErrors(({ [key]: _, ...rest }) => rest) };
}

function SaveState({ state }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {state !== "idle" && (
        <motion.span
          key={state === "pending" ? "saving" : state}
          initial={{ opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={clsx(
            "flex h-9 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium",
            state === "error" ? "text-danger" : "text-ink-2",
          )}
          role="status"
        >
          {state === "error" ? (
            <>
              <AlertCircle className="size-4" /> Not saved. Check the highlighted field.
            </>
          ) : state === "saved" ? (
            <>
              <Check className="size-4 text-success" strokeWidth={2.5} /> Saved
            </>
          ) : (
            <span className="text-shimmer">Saving</span>
          )}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export default function HrRoundEditor() {
  const { id } = useParams();
  const roundId = Number(id);
  const round = useQuery({ queryKey: ["hr", "round", roundId], queryFn: () => api.get(`/hr/rounds/${roundId}/`) });
  const job = useQuery({
    queryKey: ["hr", "job", round.data?.job],
    queryFn: () => api.get(`/hr/jobs/${round.data.job}/`),
    enabled: !!round.data,
  });
  const [settings, setSettings] = useState(null);
  const locked = !!round.data && round.data.status !== "draft";
  const autosave = useAutosave(roundId, settings, locked);
  useTitle(settings?.title || round.data?.title || "Round");

  // Settings load once; later refetches (after question edits) must not overwrite what's being typed.
  const loaded = useRef(null);
  useEffect(() => {
    if (round.data && loaded.current !== roundId) {
      loaded.current = roundId;
      setSettings(toSettings(round.data));
    }
  }, [round.data, roundId]);

  if (round.isPending || (round.data && !settings)) return <RoundEditorSkeleton />;
  if (round.isError || !round.data || !settings)
    return (
      <Card>
        <EmptyState title="Round not found" />
      </Card>
    );

  const r = round.data;
  const set = (key, value) => {
    setSettings((s) => (s ? { ...s, [key]: value } : s));
    autosave.clear(key);
  };
  const live = settings.round_type !== "test";
  const errors = autosave.errors;

  return (
    <div className="mx-auto max-w-6xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          {
            label: job.data?.title ?? "Job",
            to: job.data
              ? job.data.status === "draft"
                ? `/hr/jobs/${job.data.id}/edit?step=3`
                : `/hr/jobs/${job.data.id}`
              : undefined,
          },
          { label: `Round ${r.order}` },
        ]}
      />
      <header className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-4">
          <FormatGlyph type={settings.round_type} size={56} />
          <div className="min-w-0">
            <h1 className="truncate text-title-1">{settings.title.trim() || "Untitled round"}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-2">
              <span>
                Round {r.order} · {ROUND_TYPE[settings.round_type]}
              </span>
              <RoundStatusBadge status={r.status} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <SaveState state={autosave.state} />
          {r.status !== "draft" && (
            <ButtonLink to={`/hr/rounds/${r.id}/results`} variant="secondary" icon={<BarChart3 className="size-4" />}>
              Results
            </ButtonLink>
          )}
        </div>
      </header>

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
              <Scorecard settings={settings} set={set} locked={locked} error={errors.rubric} />
              <Card className="p-6 sm:p-7">
                <h2 className="text-title-3">Interview kit</h2>
                <p className="mt-0.5 mb-5 text-[14px] text-ink-2">
                  Only your team sees this. It sits next to the scorecard in the interview room.
                </p>
                <Textarea
                  label="What to cover"
                  value={settings.interviewer_guide}
                  onChange={(e) => set("interviewer_guide", e.target.value)}
                  error={errors.interviewer_guide}
                  minRows={5}
                  hint={
                    settings.round_type === "live_practical"
                      ? "You write the task itself when you schedule sessions. It's revealed once the session starts."
                      : "Questions to ask, what a strong answer sounds like, and red flags."
                  }
                />
              </Card>
              <Card className="p-6 sm:p-7">
                <h2 className="mb-5 text-title-3">Brief for candidates</h2>
                <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
                  <Textarea
                    label="What to prepare"
                    value={settings.instructions}
                    onChange={(e) => set("instructions", e.target.value)}
                    error={errors.instructions}
                    minRows={3}
                    hint="Sent with the invitation. Mention tools to have open, or anything to bring."
                  />
                </fieldset>
              </Card>
            </>
          ) : (
            <>
              <QuestionBuilder round={r} locked={locked} />
              <Card className="p-6 sm:p-7">
                <h2 className="text-title-3">Instructions</h2>
                <p className="mt-0.5 mb-5 text-[14px] text-ink-2">Candidates read these before the timer starts.</p>
                <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
                  <Textarea
                    label="Instructions for candidates"
                    value={settings.instructions}
                    onChange={(e) => set("instructions", e.target.value)}
                    error={errors.instructions}
                    minRows={3}
                    hint="Say how it's marked, whether wrong answers cost marks, and anything to have ready."
                  />
                </fieldset>
              </Card>
            </>
          )}
        </div>

        <aside className="min-w-0">
          <Settings
            round={r}
            settings={settings}
            set={set}
            locked={locked}
            errors={errors}
            hasQuestions={r.questions.length > 0}
          />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children, className }) {
  return (
    <section className={clsx("border-t border-hairline px-6 py-5 first:border-t-0", className)}>
      <h2 className="mb-4 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Settings({ round, settings, set, locked, errors, hasQuestions }) {
  const test = settings.round_type === "test";
  return (
    <Card className="overflow-hidden p-0">
      <Section title="Round">
        <fieldset disabled={locked} className="m-0 min-w-0 space-y-4 border-0 p-0">
          <Input
            label="Name"
            value={settings.title}
            onChange={(e) => set("title", e.target.value)}
            error={errors.title}
            maxLength={120}
          />
          <div>
            <Select
              label="Format"
              value={settings.round_type}
              disabled={locked || hasQuestions}
              onChange={(v) => {
                set("round_type", v);
                if (v !== "test" && !settings.rubric.some((c) => c.name.trim()))
                  set(
                    "rubric",
                    DEFAULT_RUBRIC[v].map((name, key) => ({ key, name, max: 10 })),
                  );
              }}
              options={FORMATS.map((f) => ({ value: f.value, label: f.label }))}
              error={errors.round_type}
              hint={
                hasQuestions && !locked
                  ? "Remove the questions to change the format."
                  : FORMATS.find((f) => f.value === settings.round_type)?.body
              }
            />
          </div>
          <Input
            label={test ? "Time limit (minutes)" : "Session length (minutes)"}
            type="number"
            min={5}
            max={600}
            value={settings.duration_minutes}
            onChange={(e) => set("duration_minutes", e.target.value)}
            error={errors.duration_minutes}
          />
        </fieldset>
      </Section>

      <Section title="Who moves on">
        <fieldset disabled={locked} className="m-0 min-w-0 space-y-4 border-0 p-0">
          <Select
            label="Rule"
            value={settings.cutoff_type}
            disabled={locked}
            onChange={(v) => {
              set("cutoff_type", v);
              set("cutoff_value", v === "top_n" ? "10" : v === "percentile" ? "25" : "60");
            }}
            options={[
              { value: "score", label: "Everyone above a score" },
              { value: "top_n", label: "The top N candidates" },
              { value: "percentile", label: "The top percent" },
            ]}
          />
          <Input
            label={
              settings.cutoff_type === "score"
                ? "Pass mark (%)"
                : settings.cutoff_type === "top_n"
                  ? "Number of candidates"
                  : "Top percent (%)"
            }
            type="number"
            min={settings.cutoff_type === "top_n" ? 1 : 0}
            max={settings.cutoff_type === "top_n" ? undefined : 100}
            value={settings.cutoff_value}
            onChange={(e) => set("cutoff_value", e.target.value)}
            error={errors.cutoff_value}
          />
          <p className="text-[13px] leading-5 text-ink-2">
            {describeCutoff(settings.cutoff_type, settings.cutoff_value)} You can preview it on the results page before
            you confirm.
          </p>
        </fieldset>
      </Section>

      {test && (
        <Section title="When it runs">
          <div className="space-y-4">
            <fieldset disabled={locked} className="min-w-0">
              <Segmented
                size="sm"
                className="w-full [&>button]:flex-1 [&>button]:justify-center"
                value={settings.schedule_mode}
                onChange={(v) => {
                  set("schedule_mode", v);
                  // A short test can't keep the default 15 minutes of late entry.
                  const duration = Number(settings.duration_minutes) || 0;
                  if (v === "fixed" && Number(settings.entry_grace_minutes) >= duration) {
                    set("entry_grace_minutes", String(Math.max(1, Math.floor(duration / 3))));
                  }
                }}
                options={[
                  { value: "window", label: "Submit by a deadline" },
                  { value: "fixed", label: "Fixed start" },
                ]}
              />
            </fieldset>
            <Input
              label={settings.schedule_mode === "fixed" ? "Starts at" : "Opens at"}
              type="datetime-local"
              value={settings.opens_at}
              disabled={locked}
              onChange={(e) => set("opens_at", e.target.value)}
              error={errors.opens_at}
            />
            <Input
              label={settings.schedule_mode === "fixed" ? "Closes at" : "Submit by"}
              type="datetime-local"
              value={settings.closes_at}
              onChange={(e) => set("closes_at", e.target.value)}
              error={errors.closes_at}
              hint={locked ? "You can extend this while the round runs. Candidates are told." : undefined}
            />
            {settings.schedule_mode === "window" && !locked && (
              <DeadlineChips
                opens={settings.opens_at}
                closes={settings.closes_at}
                onPick={(v) => set("closes_at", v)}
              />
            )}
            {settings.schedule_mode === "fixed" && (
              <Input
                label="Late entry (minutes)"
                type="number"
                min={1}
                max={240}
                value={settings.entry_grace_minutes}
                onChange={(e) => set("entry_grace_minutes", e.target.value)}
                error={errors.entry_grace_minutes}
                hint={entryHint(settings)}
              />
            )}
            <p className="text-[13px] leading-5 text-ink-2">
              {settings.schedule_mode === "window"
                ? "Candidates start any time before the deadline, then the timer runs. They're told when to start by, and reminded a day before."
                : "Everyone starts together and finishes together, so a late joiner gets less time."}
              {!locked && round.status === "draft" && " You can also set this when you start the round."}
            </p>
          </div>
        </Section>
      )}

      {test && (
        <Section title="Proctoring">
          <div className="space-y-3.5">
            {PROCTORING.map((p) => (
              <div key={p.key} className="flex items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-fill text-ink-2 [&>svg]:size-4">
                  {p.icon}
                </span>
                <Switch
                  className="min-w-0 flex-1"
                  checked={settings.proctoring[p.key]}
                  onChange={(v) => set("proctoring", { ...settings.proctoring, [p.key]: v })}
                  label={<span className="text-[14px] font-medium">{p.label}</span>}
                  description={p.description}
                  disabled={locked}
                />
              </div>
            ))}
            <div className="flex items-center gap-3 border-t border-hairline pt-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-fill text-ink-2">
                <Shuffle className="size-4" />
              </span>
              <Switch
                className="min-w-0 flex-1"
                checked={settings.shuffle_questions}
                onChange={(v) => set("shuffle_questions", v)}
                label={<span className="text-[14px] font-medium">Shuffle questions</span>}
                description="Each candidate sees a different order."
                disabled={locked}
              />
            </div>
          </div>
          <div className="mt-4 border-t border-hairline pt-4">
            <Select
              label="Auto-submit"
              value={settings.violation_limit}
              disabled={locked}
              onChange={(v) => set("violation_limit", v)}
              error={errors.violation_limit}
              options={VIOLATION_LIMITS}
            />
            <p className="mt-2 text-[12px] leading-4 text-ink-3">
              {settings.violation_limit === "off"
                ? "Nothing is submitted for a violation. Each one is logged for you to review next to the score."
                : "Leaving the test, copying, pasting and screenshots count. Camera and microphone flags never do: they're logged for you to judge."}
            </p>
          </div>
        </Section>
      )}
    </Card>
  );
}

function Scorecard({ settings, set, locked, error }) {
  const rubric = settings.rubric;
  const total = rubric.reduce((sum, c) => sum + (Number(c.max) || 0), 0);
  const nextKey = () => Math.max(-1, ...rubric.map((c) => c.key)) + 1;
  const update = (key, patch) =>
    set(
      "rubric",
      rubric.map((c) => (c.key === key ? { ...c, ...patch } : c)),
    );
  const unused = CRITERIA.filter((name) => !rubric.some((c) => c.name.trim().toLowerCase() === name.toLowerCase()));
  return (
    <Card className="p-6 sm:p-7">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-title-3">Scorecard</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">Interviewers score each criterion after the session.</p>
        </div>
        <span className="text-[14px] font-medium tabular-nums text-ink-2">{total} points</span>
      </div>
      <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
        <ol className="space-y-2.5">
          <AnimatePresence initial={false}>
            {rubric.map((c, i) => (
              <motion.li
                key={c.key}
                layout="position"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="flex items-center gap-2 sm:gap-3"
              >
                <span className="w-5 shrink-0 text-center text-[13px] font-semibold tabular-nums text-ink-3">
                  {i + 1}
                </span>
                <Input
                  dense
                  label="Criterion"
                  value={c.name}
                  onChange={(e) => update(c.key, { name: e.target.value })}
                  containerClassName="min-w-0 flex-1"
                />
                <Input
                  dense
                  label="Out of"
                  type="number"
                  min={1}
                  value={String(c.max)}
                  onChange={(e) => update(c.key, { max: e.target.value })}
                  containerClassName="w-24 shrink-0"
                />
                <IconButton
                  label="Remove criterion"
                  size="sm"
                  disabled={rubric.length <= 1}
                  onClick={() =>
                    set(
                      "rubric",
                      rubric.filter((x) => x.key !== c.key),
                    )
                  }
                >
                  <X className="size-4" />
                </IconButton>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        {error && <p className="mt-2 pl-7 text-[13px] text-danger sm:pl-8">{error}</p>}
        {!locked && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 pl-7 sm:pl-8">
            <button
              type="button"
              onClick={() => set("rubric", [...rubric, { key: nextKey(), name: "", max: 10 }])}
              className="mr-2 flex h-8 items-center gap-1.5 text-[14px] font-medium text-accent hover:underline"
            >
              <Plus className="size-4" /> Add criterion
            </button>
            {unused.slice(0, 4).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => set("rubric", [...rubric, { key: nextKey(), name, max: 10 }])}
                className="flex h-8 items-center gap-1 rounded-full bg-fill px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-fill-2 hover:text-ink"
              >
                <Plus className="size-3.5" /> {name}
              </button>
            ))}
          </div>
        )}
      </fieldset>
    </Card>
  );
}

/** A real outlined field with its real label, and a shimmer where the saved value will be. */
function FieldSkeleton({ label = "", width = "w-32" }) {
  return (
    <FieldShell label={label} floated={!!label}>
      <div className="flex-1 px-4">
        <Skeleton className={`h-3.5 ${width} !rounded-full`} />
      </div>
    </FieldShell>
  );
}

/**
 * The round before it arrives: the real breadcrumbs and settings headings and labels, with the round's own content
 * shimmering. Its format isn't known yet, so the main column keeps the question list's shape without its titles.
 */
function RoundEditorSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-6xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          { label: <Skeleton className="inline-block h-3 w-28 !rounded-full align-middle" /> },
          { label: <Skeleton className="inline-block h-3 w-14 !rounded-full align-middle" /> },
        ]}
      />
      <div className="mb-8 flex min-w-0 items-center gap-4">
        <Skeleton className="size-14 shrink-0 !rounded-[16px]" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-[clamp(1.925rem,3.3vw,2.75rem)] w-[min(18rem,80%)] !rounded-xl" />
          <Skeleton className="mt-2.5 h-3.5 w-40 !rounded-full" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <Skeleton className="h-6 w-28 !rounded-lg" />
                <Skeleton className="mt-1.5 h-3.5 w-52 max-w-full !rounded-full" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-8 w-32 !rounded-full" />
                <Skeleton className="h-8 w-36 !rounded-full" />
              </div>
            </div>
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="rounded-card bg-surface shadow-card">
                  <div className="flex h-12 items-center gap-2 px-5 pt-4 sm:px-6">
                    <Skeleton className="h-3 w-3 !rounded-full" />
                    <Skeleton className="h-[22px] w-24 !rounded-full" />
                    <Skeleton className="h-3 w-14 !rounded-full" />
                  </div>
                  <div className="px-5 pt-2 pb-5 sm:px-6">
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full !rounded-full" />
                      <Skeleton className={i ? "h-4 w-1/2 !rounded-full" : "h-4 w-3/4 !rounded-full"} />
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
            <div className="mt-3 rounded-card border border-dashed border-field/60 p-2">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {[0, 1, 2, 3].map((t) => (
                  <Skeleton key={t} className="h-11 !rounded-[14px] opacity-70" />
                ))}
              </div>
            </div>
          </section>
          <Card className="p-6 sm:p-7">
            <Skeleton className="h-6 w-28 !rounded-lg" />
            <Skeleton className="mt-1.5 mb-5 h-3.5 w-64 max-w-full !rounded-full" />
            <Skeleton className="h-28 !rounded-field" />
          </Card>
        </div>
        <aside className="min-w-0">
          <Card className="overflow-hidden p-0">
            <Section title="Round">
              <div className="space-y-4">
                <FieldSkeleton label="Name" width="w-32" />
                <div>
                  <FieldSkeleton label="Format" width="w-28" />
                  <Skeleton className="mt-2 ml-4 h-3 w-48 !rounded-full" />
                </div>
                <FieldSkeleton width="w-10" />
              </div>
            </Section>
            <Section title="Who moves on">
              <div className="space-y-4">
                <FieldSkeleton label="Rule" width="w-28" />
                <FieldSkeleton width="w-10" />
                <div className="space-y-2">
                  <Skeleton className="h-3 w-full !rounded-full" />
                  <Skeleton className="h-3 w-2/3 !rounded-full" />
                </div>
              </div>
            </Section>
          </Card>
        </aside>
      </div>
    </div>
  );
}
