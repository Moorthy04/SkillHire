import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AppWindow,
  BarChart3,
  Camera,
  CircleDot,
  ClipboardX,
  Code2,
  Info,
  ListChecks,
  Lock,
  Maximize,
  Mic,
  Pencil,
  Plus,
  Save,
  Shuffle,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { toast } from "sonner";

import { QuestionEditor } from "@/components/hr-jobs/QuestionEditor";
import { Breadcrumbs, CUTOFF_LABEL, describeCutoff, RoundStatusBadge, SectionTitle } from "@/components/hr-jobs/shared";
import { RoundIcon, useTitle } from "@/components/domain";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  IconButton,
  Input,
  Menu,
  PageSpinner,
  Segmented,
  Switch,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { fromLocalInput, plural, toLocalInput, roundTypeIfNew } from "@/lib/format";

const PROCTORING = [
  {
    key: "fullscreen",
    label: "Require full screen",
    description: "Leaving full screen is flagged for review.",
    icon: <Maximize />,
  },
  {
    key: "tab_switch",
    label: "Detect tab and window switches",
    description: "Each switch away from the test is flagged.",
    icon: <AppWindow />,
  },
  {
    key: "copy_paste",
    label: "Block copy and paste",
    description: "Attempts are blocked and flagged.",
    icon: <ClipboardX />,
  },
  {
    key: "webcam",
    label: "Webcam monitoring",
    description: "Periodic snapshots and face checks (no face, more than one face).",
    icon: <Camera />,
  },
  {
    key: "microphone",
    label: "Microphone monitoring",
    description: "Sustained background voices or noise is flagged.",
    icon: <Mic />,
  },
];

function toSettings(r) {
  return {
    title: r.title,
    instructions: r.instructions,
    duration_minutes: String(r.duration_minutes),
    schedule_mode: r.schedule_mode,
    opens_at: toLocalInput(r.opens_at),
    closes_at: toLocalInput(r.closes_at),
    cutoff_type: r.cutoff_type,
    cutoff_value: String(Number(r.cutoff_value)),
    proctoring: r.proctoring,
    shuffle_questions: r.shuffle_questions,
    rubric: r.rubric,
  };
}

export default function HrRoundEditor() {
  const { id } = useParams();
  const roundId = Number(id);
  const qc = useQueryClient();
  const confirm = useConfirm();
  const round = useQuery({ queryKey: ["hr", "round", roundId], queryFn: () => api.get(`/hr/rounds/${roundId}/`) });
  const job = useQuery({
    queryKey: ["hr", "job", round.data?.job],
    queryFn: () => api.get(`/hr/jobs/${round.data.job}/`),
    enabled: !!round.data,
  });
  const [settings, setSettings] = useState(null);
  const [errors, setErrors] = useState({});
  const [editing, setEditing] = useState(null);
  useTitle(round.data?.title ?? "Round");

  useEffect(() => {
    if (round.data) setSettings(toSettings(round.data));
  }, [round.data]);

  const locked = !!round.data && round.data.status !== "draft";
  const live = round.data?.round_type === "live_practical" || round.data?.round_type === "interview";

  const save = useMutation({
    mutationFn: () => {
      const s = settings;
      const payload = locked
        ? { closes_at: fromLocalInput(s.closes_at) }
        : {
            title: s.title.trim(),
            instructions: s.instructions,
            duration_minutes: Number(s.duration_minutes) || 60,
            schedule_mode: s.schedule_mode,
            opens_at: fromLocalInput(s.opens_at),
            closes_at: fromLocalInput(s.closes_at),
            cutoff_type: s.cutoff_type,
            cutoff_value: s.cutoff_value || "0",
            proctoring: s.proctoring,
            shuffle_questions: s.shuffle_questions,
            rubric: s.rubric.map((c) => ({ name: c.name.trim(), max: Number(c.max) || 0 })),
          };
      return api.patch(`/hr/rounds/${roundId}/`, payload);
    },
    onSuccess: () => {
      setErrors({});
      toast.success("Round saved");
      qc.invalidateQueries({ queryKey: ["hr", "round", roundId] });
      qc.invalidateQueries({ queryKey: ["hr", "rounds"] });
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const next = {};
        for (const key of [
          "title",
          "duration_minutes",
          "opens_at",
          "closes_at",
          "cutoff_value",
          "rubric",
          "instructions",
        ]) {
          const msg = e.fieldError(key);
          if (msg) next[key] = msg;
        }
        setErrors(next);
      }
      toast.error(errorMessage(e));
    },
  });

  const removeQuestion = useMutation({
    mutationFn: (qid) => api.delete(`/hr/questions/${qid}/`),
    onSuccess: () => {
      toast.success("Question removed");
      qc.invalidateQueries({ queryKey: ["hr", "round", roundId] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (round.isPending || (round.data && !settings)) return <PageSpinner />;
  if (round.isError || !round.data || !settings)
    return (
      <Card>
        <EmptyState title="Round not found" />
      </Card>
    );
  const r = round.data;
  const set = (key, value) => {
    setSettings((s) => (s ? { ...s, [key]: value } : s));
    setErrors(({ [key]: _, ...rest }) => rest);
  };
  const totalMarks = r.questions.reduce((sum, q) => sum + Number(q.marks), 0);
  const rubricTotal = settings.rubric.reduce((sum, c) => sum + (Number(c.max) || 0), 0);
  const defaultKind = r.round_type === "coding" ? "coding" : "mcq_single";

  return (
    <div className="mx-auto max-w-5xl">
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
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <RoundIcon type={r.round_type} size={52} />
          <div>
            <h1 className="text-title-1">{r.title}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
              <span>
                Round {r.order}
                {roundTypeIfNew(r) && ` · ${roundTypeIfNew(r)}`}
              </span>
              <RoundStatusBadge status={r.status} />
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {r.status !== "draft" && (
            <ButtonLink to={`/hr/rounds/${r.id}/results`} variant="secondary" icon={<BarChart3 className="size-4" />}>
              Results
            </ButtonLink>
          )}
          <Button icon={<Save className="size-4" />} loading={save.isPending} onClick={() => save.mutate()}>
            Save
          </Button>
        </div>
      </header>

      {locked && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl bg-fill p-4 text-[14px] text-ink-2">
          <Lock className="mt-0.5 size-4 shrink-0 text-ink" />
          <span>
            This round has started, so its rules and questions are locked to keep scoring fair for everyone. You can
            still extend the closing time.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card className="p-6 sm:p-7">
            <SectionTitle title="Details" />
            <fieldset disabled={locked} className="m-0 grid min-w-0 gap-5 border-0 p-0 sm:grid-cols-2">
              <Input
                label="Round title"
                value={settings.title}
                onChange={(e) => set("title", e.target.value)}
                error={errors.title}
                containerClassName="sm:col-span-2"
              />
              <Textarea
                label="Instructions for candidates"
                value={settings.instructions}
                onChange={(e) => set("instructions", e.target.value)}
                minRows={4}
                containerClassName="sm:col-span-2"
                hint={
                  live
                    ? "Shared before the session — what to prepare and which tools to have open."
                    : "Shown on the start screen before the test begins."
                }
              />
              {!live && (
                <Input
                  label="Duration (minutes)"
                  type="number"
                  min={5}
                  max={600}
                  value={settings.duration_minutes}
                  onChange={(e) => set("duration_minutes", e.target.value)}
                  error={errors.duration_minutes}
                />
              )}
            </fieldset>
          </Card>

          {!live && (
            <Card className="p-6 sm:p-7">
              <SectionTitle title="Schedule" subtitle="You can also set these when you start the round." />
              <div className="space-y-5">
                <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
                  <Segmented
                    value={settings.schedule_mode}
                    onChange={(v) => set("schedule_mode", v)}
                    options={[
                      { value: "window", label: "Flexible window" },
                      { value: "fixed", label: "Fixed start time" },
                    ]}
                  />
                  <p className="mt-2 text-[13px] text-ink-2">
                    {settings.schedule_mode === "window"
                      ? "Candidates start whenever they like inside the window and get the full duration."
                      : "Everyone starts together. Entry closes 15 minutes after the start time."}
                  </p>
                </fieldset>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label={settings.schedule_mode === "fixed" ? "Starts at" : "Opens at"}
                    type="datetime-local"
                    value={settings.opens_at}
                    disabled={locked}
                    onChange={(e) => set("opens_at", e.target.value)}
                    error={errors.opens_at}
                  />
                  <Input
                    label="Closes at"
                    type="datetime-local"
                    value={settings.closes_at}
                    onChange={(e) => set("closes_at", e.target.value)}
                    error={errors.closes_at}
                    hint={locked ? "You can extend this while the round runs." : undefined}
                  />
                </div>
              </div>
            </Card>
          )}

          {!live ? (
            <Card className="p-6 sm:p-7">
              <SectionTitle
                title="Questions"
                subtitle={`${plural(r.questions.length, "question")} · ${totalMarks} marks in total`}
                action={
                  !locked && (
                    <Menu
                      trigger={(p) => (
                        <Button icon={<Plus className="size-4" />} {...p}>
                          Add question
                        </Button>
                      )}
                      items={[
                        {
                          label: "Single correct answer",
                          icon: <CircleDot />,
                          onClick: () => setEditing({ question: null, kind: "mcq_single" }),
                        },
                        {
                          label: "Multiple correct answers",
                          icon: <ListChecks />,
                          onClick: () => setEditing({ question: null, kind: "mcq_multi" }),
                        },
                        {
                          label: "Coding problem",
                          icon: <Code2 />,
                          onClick: () => setEditing({ question: null, kind: "coding" }),
                        },
                      ]}
                    />
                  )
                }
              />
              {r.questions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-field/50 px-6 py-10 text-center">
                  <p className="text-headline">No questions yet</p>
                  <p className="mt-1 text-[14px] text-ink-2">
                    {r.round_type === "coding"
                      ? "Most coding rounds use two problems: a warm-up and a harder one."
                      : "Aim for questions that take a minute or two each."}
                  </p>
                  {!locked && (
                    <Button
                      className="mt-5"
                      icon={<Plus className="size-4" />}
                      onClick={() => setEditing({ question: null, kind: defaultKind })}
                    >
                      {r.round_type === "coding" ? "Add a coding problem" : "Add the first question"}
                    </Button>
                  )}
                </div>
              ) : (
                <ol className="space-y-3">
                  <AnimatePresence initial={false}>
                    {r.questions.map((q, i) => (
                      <motion.li
                        key={q.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        className="group flex items-start gap-4 rounded-2xl border border-hairline p-4 transition-colors hover:bg-fill/40"
                      >
                        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-fill text-[13px] font-semibold tabular-nums text-ink-2">
                          {i + 1}
                        </span>
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() => setEditing({ question: q, kind: q.kind })}
                        >
                          <span className="mb-1 flex flex-wrap items-center gap-2">
                            <Badge tone={q.kind === "coding" ? "success" : "accent"}>
                              {q.kind === "coding"
                                ? "Coding"
                                : q.kind === "mcq_multi"
                                  ? "Multiple answers"
                                  : "Single answer"}
                            </Badge>
                            <span className="text-[13px] text-ink-2">
                              {Number(q.marks)} marks
                              {Number(q.negative_marks) > 0 && ` · −${Number(q.negative_marks)} if wrong`}
                            </span>
                          </span>
                          {q.title && <span className="block text-headline">{q.title}</span>}
                          <span className="line-clamp-2 block whitespace-pre-line text-[14px] text-ink-2">
                            {q.body}
                          </span>
                          {q.kind === "coding" ? (
                            <span className="mt-1.5 block text-[12px] text-ink-3">
                              {q.languages.join(", ")} · {q.test_cases.filter((c) => c.is_sample).length} sample,{" "}
                              {q.test_cases.filter((c) => !c.is_sample).length} hidden test cases
                            </span>
                          ) : (
                            <span className="mt-1.5 block text-[12px] text-ink-3">
                              {q.options.length} options · answer{" "}
                              {q.correct_options.map((c) => c.toUpperCase()).join(", ")}
                            </span>
                          )}
                        </button>
                        <div className="flex shrink-0 gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                          <IconButton
                            label={locked ? "View" : "Edit"}
                            size="sm"
                            onClick={() => setEditing({ question: q, kind: q.kind })}
                          >
                            <Pencil className="size-4" />
                          </IconButton>
                          {!locked && (
                            <IconButton
                              label="Delete"
                              size="sm"
                              className="hover:!text-danger"
                              onClick={async () => {
                                if (await confirm({ title: "Delete this question?", confirm: "Delete", danger: true }))
                                  removeQuestion.mutate(q.id);
                              }}
                            >
                              <Trash2 className="size-4" />
                            </IconButton>
                          )}
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ol>
              )}
            </Card>
          ) : (
            <Card className="p-6 sm:p-7">
              <SectionTitle
                title="Scorecard"
                subtitle={`Interviewers score each criterion. ${rubricTotal} points in total.`}
              />
              <fieldset disabled={locked} className="m-0 min-w-0 space-y-3 border-0 p-0">
                {settings.rubric.map((c, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Input
                      label="Criterion"
                      value={c.name}
                      onChange={(e) =>
                        set(
                          "rubric",
                          settings.rubric.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                        )
                      }
                      containerClassName="flex-1"
                    />
                    <Input
                      label="Out of"
                      type="number"
                      min={1}
                      value={String(c.max)}
                      onChange={(e) =>
                        set(
                          "rubric",
                          settings.rubric.map((x, j) => (j === i ? { ...x, max: Number(e.target.value) } : x)),
                        )
                      }
                      containerClassName="w-28"
                    />
                    <IconButton
                      label="Remove criterion"
                      size="sm"
                      disabled={settings.rubric.length <= 1}
                      onClick={() =>
                        set(
                          "rubric",
                          settings.rubric.filter((_, j) => j !== i),
                        )
                      }
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                ))}
                {errors.rubric && <p className="text-[13px] text-danger">{errors.rubric}</p>}
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Plus className="size-4" />}
                  onClick={() => set("rubric", [...settings.rubric, { name: "", max: 10 }])}
                >
                  Add criterion
                </Button>
              </fieldset>
              <p className="mt-4 flex items-start gap-2 rounded-2xl bg-fill/60 p-4 text-[13px] text-ink-2">
                <Info className="mt-px size-4 shrink-0" />
                {r.round_type === "live_practical"
                  ? "The candidate shares their screen and works on a task you reveal when the session starts. You write the task when you schedule sessions."
                  : "A one-on-one conversation over video. The interviewer fills in this scorecard right after the call."}
              </p>
            </Card>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <SectionTitle title="Cutoff" />
            <fieldset disabled={locked} className="m-0 min-w-0 space-y-4 border-0 p-0">
              <Segmented
                size="sm"
                value={settings.cutoff_type}
                onChange={(v) => set("cutoff_type", v)}
                options={["score", "top_n", "percentile"].map((t) => ({ value: t, label: CUTOFF_LABEL[t] }))}
              />
              <Input
                label={
                  settings.cutoff_type === "score"
                    ? "Minimum score (%)"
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
                {describeCutoff(settings.cutoff_type, settings.cutoff_value)} You can preview and adjust it on the
                results page before confirming.
              </p>
            </fieldset>
          </Card>

          {!live && (
            <Card className="p-6">
              <SectionTitle title="Proctoring" />
              <div className="space-y-4">
                {PROCTORING.map((p) => (
                  <div key={p.key} className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-fill text-ink-2 [&>svg]:size-4">
                      {p.icon}
                    </span>
                    <Switch
                      className="flex-1"
                      checked={settings.proctoring[p.key]}
                      onChange={(v) => set("proctoring", { ...settings.proctoring, [p.key]: v })}
                      label={<span className="text-[14px] font-medium">{p.label}</span>}
                      description={p.description}
                      disabled={locked}
                    />
                  </div>
                ))}
                <div className="flex items-start gap-3 border-t border-hairline pt-4">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-fill text-ink-2">
                    <Shuffle className="size-4" />
                  </span>
                  <Switch
                    className="flex-1"
                    checked={settings.shuffle_questions}
                    onChange={(v) => set("shuffle_questions", v)}
                    label={<span className="text-[14px] font-medium">Shuffle question order</span>}
                    description="Each candidate sees a different order."
                    disabled={locked}
                  />
                </div>
              </div>
              <p className="mt-4 text-[12px] leading-4 text-ink-3">
                Nothing is auto-submitted for violations. Every event is logged for you to review alongside the score.
              </p>
            </Card>
          )}
        </aside>
      </div>

      {editing && (
        <QuestionEditor
          open
          onClose={() => setEditing(null)}
          roundId={roundId}
          question={editing.question}
          kind={editing.kind}
          readOnly={locked}
        />
      )}
    </div>
  );
}
