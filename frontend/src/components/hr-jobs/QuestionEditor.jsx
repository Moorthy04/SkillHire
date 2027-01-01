import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { AlertTriangle, Check, CheckCircle2, Clock, Eye, EyeOff, Play, Plus, Trash2, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Badge,
  Button,
  Checkbox,
  IconButton,
  Input,
  Modal,
  Segmented,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { inCatalogOrder, LANGUAGES, starterFor } from "@/lib/languages";
import { LanguagePicker } from "@/components/candidate/LanguagePicker";

import { CodeEditor } from "./CodeEditor";

const STARTER = Object.fromEntries(Object.entries(LANGUAGES).map(([key, lang]) => [key, lang.template]));

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

function blank(kind) {
  return {
    kind,
    title: "",
    body: "",
    options:
      kind === "coding"
        ? []
        : [
            { id: "a", text: "" },
            { id: "b", text: "" },
            { id: "c", text: "" },
            { id: "d", text: "" },
          ],
    correct_options: [],
    marks: kind === "coding" ? "10" : "1",
    negative_marks: "0",
    languages: kind === "coding" ? ["python"] : [],
    starter_code: {},
    time_limit_seconds: "5",
    test_cases:
      kind === "coding"
        ? [
            { input: "", expected_output: "", is_sample: true, weight: 1 },
            { input: "", expected_output: "", is_sample: false, weight: 1 },
          ]
        : [],
  };
}

function fromQuestion(q) {
  return {
    kind: q.kind,
    title: q.title,
    body: q.body,
    options: q.options,
    correct_options: q.correct_options,
    marks: String(Number(q.marks)),
    negative_marks: String(Number(q.negative_marks)),
    languages: q.languages,
    starter_code: q.starter_code,
    time_limit_seconds: String(q.time_limit_seconds),
    test_cases: q.test_cases,
  };
}

export function useLanguages() {
  return useQuery({
    queryKey: ["hr", "languages"],
    queryFn: () => api.get("/languages/"),
    staleTime: Infinity,
  });
}

/** Which languages this server's code runner can execute now (GET /runner/). */
export function useRunnerStatus() {
  return useQuery({
    queryKey: ["hr", "runner"],
    queryFn: () => api.get("/runner/"),
    staleTime: 60_000,
  });
}

export function QuestionEditor({ open, onClose, roundId, question, kind, readOnly }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(() => blank(kind));
  const [errors, setErrors] = useState({});
  const [starterLang, setStarterLang] = useState("python");
  const languages = useLanguages();
  const runner = useRunnerStatus();
  const runnable = runner.data?.languages;
  const cantRun = runnable ? draft.languages.filter((l) => runnable[l] === false) : [];

  useEffect(() => {
    if (!open) return;
    const d = question ? fromQuestion(question) : blank(kind);
    setDraft(d);
    setErrors({});
    setStarterLang(d.languages[0] ?? "python");
  }, [open, question, kind]);

  // A new coding question allows every language the server can run, until HR narrows it down.
  const available = languages.data;
  useEffect(() => {
    if (!open || question || kind !== "coding" || !available) return;
    setDraft((d) => (d.languages.length === 1 && d.languages[0] === "python" ? { ...d, languages: Object.keys(available) } : d));
  }, [open, question, kind, available]);

  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        round: roundId,
        kind: draft.kind,
        title: draft.title.trim(),
        body: draft.body.trim(),
        options: draft.kind === "coding" ? [] : draft.options.map((o) => ({ ...o, text: o.text.trim() })),
        correct_options: draft.kind === "coding" ? [] : draft.correct_options,
        marks: draft.marks || "0",
        negative_marks: draft.kind === "coding" ? "0" : draft.negative_marks || "0",
        languages: draft.kind === "coding" ? draft.languages : [],
        starter_code:
          draft.kind === "coding"
            ? Object.fromEntries(draft.languages.map((l) => [l, draft.starter_code[l] ?? ""]))
            : {},
        time_limit_seconds: Number(draft.time_limit_seconds) || 5,
        test_cases: draft.kind === "coding" ? draft.test_cases.map(({ id: _id, ...c }) => c) : [],
      };
      return question ? api.patch(`/hr/questions/${question.id}/`, payload) : api.post("/hr/questions/", payload);
    },
    onSuccess: () => {
      toast.success(question ? "Question updated" : "Question added");
      qc.invalidateQueries({ queryKey: ["hr", "round", roundId] });
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const next = {};
        for (const key of [
          "body",
          "options",
          "correct_options",
          "languages",
          "marks",
          "negative_marks",
          "test_cases",
          "title",
          "time_limit_seconds",
        ]) {
          const msg = e.fieldError(key);
          if (msg) next[key] = msg;
        }
        if (e.errors.test_cases && !next.test_cases) next.test_cases = "Every test case needs an expected output.";
        setErrors(next);
      }
      toast.error(errorMessage(e));
    },
  });

  const validate = () => {
    const e = {};
    if (!draft.body.trim()) e.body = draft.kind === "coding" ? "Describe the problem." : "Write the question.";
    if (draft.kind !== "coding") {
      if (draft.options.filter((o) => o.text.trim()).length < 2) e.options = "Add at least two options.";
      else if (draft.options.some((o) => !o.text.trim())) e.options = "Fill in or remove empty options.";
      if (!draft.correct_options.length) e.correct_options = "Mark the correct answer.";
    } else {
      if (!draft.languages.length) e.languages = "Allow at least one language.";
      if (!draft.test_cases.length) e.test_cases = "Add at least one test case.";
      else if (draft.test_cases.some((c) => !c.expected_output.trim()))
        e.test_cases = "Every test case needs an expected output.";
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const langOptions = Object.entries(languages.data ?? {}).map(([value, label]) => ({ value, label }));
  const isCoding = draft.kind === "coding";
  const title = readOnly ? "Question" : question ? "Edit question" : isCoding ? "New coding problem" : "New question";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size={isCoding ? "xl" : "lg"}
      title={title}
      description={readOnly ? "This round has started, so its questions are locked." : undefined}
      footer={
        readOnly ? (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={() => validate() && save.mutate()}>
              {question ? "Save changes" : "Add question"}
            </Button>
          </>
        )
      }
    >
      <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-6 border-0 p-0">
        {!isCoding && (
          <Segmented
            value={draft.kind}
            onChange={(k) => {
              set("kind", k);
              if (k === "mcq_single" && draft.correct_options.length > 1)
                set("correct_options", draft.correct_options.slice(0, 1));
            }}
            options={[
              { value: "mcq_single", label: "One correct answer" },
              { value: "mcq_multi", label: "Several correct answers" },
            ]}
          />
        )}
        {isCoding && (
          <Input
            label="Problem title"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            error={errors.title}
          />
        )}
        <Textarea
          label={isCoding ? "Problem statement" : "Question"}
          value={draft.body}
          onChange={(e) => set("body", e.target.value)}
          error={errors.body}
          minRows={isCoding ? 6 : 3}
          required
          hint={
            isCoding
              ? "Explain the input and output format clearly. Candidates read input from standard input and print to standard output."
              : undefined
          }
        />

        {!isCoding && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-headline">Options</span>
              <span className="text-[13px] text-ink-2">
                {draft.kind === "mcq_multi" ? "Tick every correct option" : "Tick the correct option"}
              </span>
            </div>
            <div className="space-y-2.5">
              <AnimatePresence initial={false}>
                {draft.options.map((option, i) => {
                  const correct = draft.correct_options.includes(option.id);
                  return (
                    <motion.div
                      key={option.id}
                      layout
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const next =
                            draft.kind === "mcq_single"
                              ? [option.id]
                              : correct
                                ? draft.correct_options.filter((c) => c !== option.id)
                                : [...draft.correct_options, option.id];
                          set("correct_options", next);
                        }}
                        aria-label={correct ? "Marked correct" : "Mark as correct"}
                        className={clsx(
                          "grid size-9 shrink-0 place-items-center border-[1.5px] transition-colors",
                          draft.kind === "mcq_single" ? "rounded-full" : "rounded-[10px]",
                          correct
                            ? "border-success bg-success text-white"
                            : "border-field/60 text-transparent hover:border-success/60 hover:text-success/40",
                        )}
                      >
                        <Check className="size-4" strokeWidth={3} />
                      </button>
                      <Input
                        label={`Option ${LETTERS[i]?.toUpperCase() ?? i + 1}`}
                        value={option.text}
                        onChange={(e) =>
                          set(
                            "options",
                            draft.options.map((o) => (o.id === option.id ? { ...o, text: e.target.value } : o)),
                          )
                        }
                        containerClassName="flex-1"
                      />
                      <IconButton
                        label="Remove option"
                        size="sm"
                        disabled={draft.options.length <= 2}
                        onClick={() => {
                          set(
                            "options",
                            draft.options.filter((o) => o.id !== option.id),
                          );
                          set(
                            "correct_options",
                            draft.correct_options.filter((c) => c !== option.id),
                          );
                        }}
                      >
                        <Trash2 className="size-4" />
                      </IconButton>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
            {(errors.options || errors.correct_options) && (
              <p className="mt-2 text-[13px] text-danger">{errors.options || errors.correct_options}</p>
            )}
            {draft.options.length < 8 && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                icon={<Plus className="size-4" />}
                onClick={() => {
                  const id = [...LETTERS].find((l) => !draft.options.some((o) => o.id === l)) ?? String(Date.now());
                  set("options", [...draft.options, { id, text: "" }]);
                }}
              >
                Add option
              </Button>
            )}
          </div>
        )}

        <div className={clsx("grid gap-4", isCoding ? "sm:grid-cols-2" : "sm:grid-cols-2")}>
          <Input
            label="Marks"
            type="number"
            min={0}
            step="0.5"
            value={draft.marks}
            onChange={(e) => set("marks", e.target.value)}
            error={errors.marks}
          />
          {!isCoding ? (
            <Input
              label="Negative marks"
              type="number"
              min={0}
              step="0.25"
              value={draft.negative_marks}
              onChange={(e) => set("negative_marks", e.target.value)}
              error={errors.negative_marks}
              hint="Deducted for a wrong answer. Unanswered costs nothing."
            />
          ) : (
            <Input
              label="Time limit per test (seconds)"
              type="number"
              min={1}
              max={20}
              value={draft.time_limit_seconds}
              onChange={(e) => set("time_limit_seconds", e.target.value)}
            />
          )}
        </div>

        {isCoding && (
          <>
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-headline">Allowed languages</span>
                {!languages.isPending && !readOnly && (
                  <span className="flex gap-1 text-[13px]">
                    <button
                      type="button"
                      className="rounded-md px-2 py-1 font-medium text-accent hover:bg-accent-soft focus-ring"
                      onClick={() => set("languages", langOptions.map((l) => l.value))}
                    >
                      Allow all
                    </button>
                    <button
                      type="button"
                      className="rounded-md px-2 py-1 font-medium text-ink-2 hover:bg-fill focus-ring"
                      onClick={() => set("languages", [])}
                    >
                      Clear
                    </button>
                  </span>
                )}
              </div>
              {languages.isPending ? (
                <div role="status" aria-label="Loading languages" className="flex flex-wrap gap-2">
                  {["w-24", "w-28", "w-16", "w-12", "w-[72px]"].map((w) => (
                    <Skeleton key={w} className={clsx("h-9 !rounded-full", w)} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {langOptions.map((lang) => {
                    const on = draft.languages.includes(lang.value);
                    return (
                      <button
                        key={lang.value}
                        type="button"
                        onClick={() => {
                          const next = on
                            ? draft.languages.filter((l) => l !== lang.value)
                            : [...draft.languages, lang.value];
                          set("languages", next);
                          if (!on) setStarterLang(lang.value);
                          else if (starterLang === lang.value) setStarterLang(next[0] ?? "python");
                        }}
                        className={clsx(
                          "flex h-9 items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium transition-colors",
                          on ? "border-accent bg-accent-soft text-accent" : "border-hairline text-ink-2 hover:bg-fill",
                        )}
                      >
                        {on && <Check className="size-3.5" strokeWidth={3} />}
                        {lang.label}
                        {runnable?.[lang.value] === false && (
                          <span
                            title="This server's code runner can't run it yet"
                            aria-label="(can't run on this server yet)"
                            className="size-1.5 rounded-full bg-warning"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              {errors.languages && <p className="mt-2 text-[13px] text-danger">{errors.languages}</p>}
              {cantRun.length > 0 && (
                <p className="mt-3 flex gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-[13px] leading-5 text-ink">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                  <span>
                    {runner.data.error ||
                      `This server has no code runner yet, so ${cantRun.length === 1 ? "one allowed language" : `${cantRun.length} allowed languages`} (marked with a dot) can't run. Your administrator can start SkillHire's bundled runner to enable every language.`}
                  </span>
                </p>
              )}
            </div>

            {draft.languages.length > 0 && (
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-headline">Starter code</span>
                  <LanguagePicker
                    value={draft.languages.includes(starterLang) ? starterLang : draft.languages[0]}
                    onChange={setStarterLang}
                    options={inCatalogOrder(draft.languages, languages.data).map((l) => ({
                      value: l,
                      label: languages.data?.[l] ?? l,
                    }))}
                  />
                </div>
                <CodeEditor
                  language={draft.languages.includes(starterLang) ? starterLang : draft.languages[0]}
                  value={(() => {
                    const l = draft.languages.includes(starterLang) ? starterLang : draft.languages[0];
                    return draft.starter_code[l] || STARTER[l] || "";
                  })()}
                  onChange={(v) =>
                    set("starter_code", {
                      ...draft.starter_code,
                      [draft.languages.includes(starterLang) ? starterLang : draft.languages[0]]: v,
                    })
                  }
                  height={220}
                  readOnly={readOnly}
                />
              </div>
            )}

            <TestCases cases={draft.test_cases} onChange={(c) => set("test_cases", c)} error={errors.test_cases} />

            {question && !readOnly && (
              <SolutionTester
                question={question}
                langOptions={langOptions.filter((l) => question.languages.includes(l.value))}
              />
            )}
          </>
        )}
      </fieldset>
    </Modal>
  );
}

function TestCases({ cases, onChange, error }) {
  const update = (i, patch) => onChange(cases.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div>
      <div className="mb-1 text-headline">Test cases</div>
      <p className="mb-3 text-[13px] text-ink-2">
        Sample cases are shown to candidates; hidden ones decide the score. Marks are split by weight across all cases.
      </p>
      <div className="space-y-3">
        {cases.map((c, i) => (
          <div key={i} className="rounded-2xl border border-hairline p-4">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <span className="text-[14px] font-medium">Case {i + 1}</span>
              <Badge tone={c.is_sample ? "accent" : "neutral"}>
                {c.is_sample ? (
                  <>
                    <Eye className="size-3" />
                    Sample
                  </>
                ) : (
                  <>
                    <EyeOff className="size-3" />
                    Hidden
                  </>
                )}
              </Badge>
              <div className="ml-auto flex items-center gap-3">
                <Checkbox
                  checked={c.is_sample}
                  onChange={(v) => update(i, { is_sample: v })}
                  label="Show to candidates"
                />
                <IconButton
                  label="Remove case"
                  size="sm"
                  disabled={cases.length <= 1}
                  onClick={() => onChange(cases.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_110px]">
              <Textarea
                label="Input"
                value={c.input}
                onChange={(e) => update(i, { input: e.target.value })}
                minRows={2}
                className="font-mono text-[14px]"
              />
              <Textarea
                label="Expected output"
                value={c.expected_output}
                onChange={(e) => update(i, { expected_output: e.target.value })}
                minRows={2}
                className="font-mono text-[14px]"
              />
              <Input
                label="Weight"
                type="number"
                min={1}
                value={String(c.weight)}
                onChange={(e) => update(i, { weight: Math.max(1, Number(e.target.value) || 1) })}
              />
            </div>
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
      <Button
        variant="ghost"
        size="sm"
        className="mt-2"
        icon={<Plus className="size-4" />}
        onClick={() => onChange([...cases, { input: "", expected_output: "", is_sample: false, weight: 1 }])}
      >
        Add test case
      </Button>
    </div>
  );
}

function SolutionTester({ question, langOptions }) {
  const [language, setLanguage] = useState(question.languages[0] ?? "python");
  const [code, setCode] = useState(starterFor(question, question.languages[0]));
  const run = useMutation({
    mutationFn: () => api.post(`/hr/questions/${question.id}/run/`, { language, code }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="rounded-2xl bg-fill/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-headline">Test a reference solution</div>
          <p className="text-[13px] text-ink-2">Runs the saved test cases, so save changes to cases first.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            label="Language"
            value={language}
            onChange={(l) => {
              if (code.trim() === starterFor(question, language).trim()) setCode(starterFor(question, l));
              setLanguage(l);
            }}
            options={langOptions}
            className="w-44"
          />
          <Button icon={<Play className="size-4" />} loading={run.isPending} onClick={() => run.mutate()}>
            Run
          </Button>
        </div>
      </div>
      <CodeEditor language={language} value={code} onChange={setCode} height={200} />
      {run.data && (
        <div className="mt-3">
          <div
            className={clsx(
              "mb-2 text-[14px] font-semibold",
              run.data.passed === run.data.total ? "text-success" : "text-warning",
            )}
          >
            {run.data.passed} of {run.data.total} test cases passed
          </div>
          <div className="flex flex-wrap gap-2">
            {run.data.results.map((r, i) => (
              <span
                key={r.case_id}
                title={r.stderr || r.status}
                className={clsx(
                  "flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px]",
                  r.passed ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
                )}
              >
                {r.passed ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                Case {i + 1} · {r.status.replace("_", " ")}
                <span className="flex items-center gap-0.5 opacity-70">
                  <Clock className="size-3" />
                  {r.time_ms}ms
                </span>
              </span>
            ))}
          </div>
          {run.data.results.find((r) => !r.passed && r.stderr) && (
            <pre className="mt-3 max-h-40 overflow-auto rounded-xl bg-surface p-3 font-mono text-[12px] text-danger scrollbar-thin">
              {run.data.results.find((r) => !r.passed && r.stderr)?.stderr}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
