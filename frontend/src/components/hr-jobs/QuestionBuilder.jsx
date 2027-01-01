import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  Check,
  CircleDot,
  ClipboardPaste,
  Code2,
  Copy,
  Database,
  GripVertical,
  Library,
  ListChecks,
  Plus,
  ToggleLeft,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button, IconButton, Input, Segmented, Textarea, useConfirm } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { plural } from "@/lib/format";
import { isProblem } from "@/lib/languages";

import { BankModal, ImportModal } from "./QuestionImport";
import { DatabaseQuestionEditor } from "./DatabaseQuestionEditor";
import { QuestionEditor } from "./QuestionEditor";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const MAX_OPTIONS = 10;
const MOD_KEY = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

export const KIND_LABEL = {
  mcq_single: "Single answer",
  mcq_multi: "Multiple answers",
  coding: "Coding",
  database: "Database",
};

const ADD = [
  { kind: "mcq_single", label: "Single answer", icon: CircleDot },
  { kind: "mcq_multi", label: "Multiple answers", icon: ListChecks },
  { kind: "true_false", label: "True or false", icon: ToggleLeft },
  { kind: "coding", label: "Coding problem", icon: Code2 },
  { kind: "database", label: "SQL / pandas problem", icon: Database },
];

function blankChoice(kind) {
  const trueFalse = kind === "true_false";
  return {
    kind: trueFalse ? "mcq_single" : kind,
    body: "",
    options: trueFalse
      ? [
          { id: "a", text: "True" },
          { id: "b", text: "False" },
        ]
      : [
          { id: "a", text: "" },
          { id: "b", text: "" },
          { id: "c", text: "" },
          { id: "d", text: "" },
        ],
    correct_options: [],
    marks: "1",
    negative_marks: "0",
  };
}

function fromQuestion(q) {
  return {
    kind: q.kind,
    body: q.body,
    options: q.options,
    correct_options: q.correct_options,
    marks: String(Number(q.marks)),
    negative_marks: String(Number(q.negative_marks)),
  };
}

/** Strips "A.", "b)", "1.", "-" and "•" from pasted option lines. */
function cleanOption(line) {
  return line.replace(/^\s*(?:[-•*]|\(?[A-Za-z0-9]{1,2}[.)])\s+/, "").trim();
}

export function QuestionBuilder({ round, locked }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [order, setOrder] = useState(round.questions);
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(null);
  const [coding, setCoding] = useState(null);
  const [importing, setImporting] = useState(false);
  const [banking, setBanking] = useState(false);
  const endRef = useRef(null);

  useEffect(() => setOrder(round.questions), [round.questions]);

  const busy = editing !== null || adding !== null;
  useEffect(() => {
    if (!busy) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["hr", "round", round.id] }),
      qc.invalidateQueries({ queryKey: ["hr", "rounds"] }),
    ]);

  const reorder = useMutation({
    mutationFn: (ids) => api.post(`/hr/rounds/${round.id}/reorder-questions/`, { ids }),
    onSuccess: refresh,
    onError: (e) => {
      toast.error(errorMessage(e));
      setOrder(round.questions);
    },
  });
  const duplicate = useMutation({
    mutationFn: (id) => api.post(`/hr/questions/${id}/duplicate/`),
    onSuccess: async () => {
      await refresh();
      toast.success("Question duplicated");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/hr/questions/${id}/`),
    onSuccess: async () => {
      await refresh();
      toast.success("Question deleted");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const add = (kind) => {
    if (kind === "coding" || kind === "database") {
      setCoding({ question: null, kind });
      return;
    }
    setEditing(null);
    setAdding(kind);
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  };

  const totalMarks = round.questions.reduce((sum, q) => sum + Number(q.marks), 0);
  const codingCount = round.questions.filter(isProblem).length;

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-title-3">Questions</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">
            {round.questions.length
              ? [
                  plural(round.questions.length, "question"),
                  codingCount ? plural(codingCount, "coding problem") : null,
                  `${totalMarks} marks`,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Add them one by one, paste a list, or pick from the bank."}
          </p>
        </div>
        {!locked && (
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={<Library className="size-4" />} onClick={() => setBanking(true)}>
              Question bank
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<ClipboardPaste className="size-4" />}
              onClick={() => setImporting(true)}
            >
              Paste questions
            </Button>
          </div>
        )}
      </div>

      {order.length > 0 && (
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-3">
          {order.map((q, index) => (
            <QuestionItem
              key={q.id}
              question={q}
              index={index}
              locked={locked}
              editing={editing === q.id}
              roundId={round.id}
              onEdit={() => {
                if (isProblem(q)) setCoding({ question: q, kind: q.kind });
                else if (!locked) {
                  setAdding(null);
                  setEditing(q.id);
                }
              }}
              onDone={() => setEditing(null)}
              onSaved={refresh}
              onDuplicate={() => duplicate.mutate(q.id)}
              onDelete={async () => {
                if (await confirm({ title: "Delete this question?", confirm: "Delete", danger: true }))
                  remove.mutate(q.id);
              }}
              onDrop={() => {
                const ids = order.map((x) => x.id);
                if (ids.join() !== round.questions.map((x) => x.id).join()) reorder.mutate(ids);
              }}
            />
          ))}
        </Reorder.Group>
      )}

      <div ref={endRef}>
        <AnimatePresence initial={false}>
          {adding && (
            <motion.div
              key="new"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              className={clsx(order.length > 0 && "mt-3")}
            >
              <ChoiceEditor
                roundId={round.id}
                number={order.length + 1}
                initialKind={adding}
                onCancel={() => setAdding(null)}
                onSaved={async () => {
                  await refresh();
                  setAdding(null);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {!locked && !adding && <AddBar onAdd={add} empty={order.length === 0} />}

      {locked && order.length === 0 && (
        <p className="rounded-card bg-fill/60 p-6 text-center text-[14px] text-ink-2">This round has no questions.</p>
      )}

      {coding?.kind === "database" && (
        <DatabaseQuestionEditor
          open
          onClose={() => setCoding(null)}
          roundId={round.id}
          question={coding.question}
          readOnly={locked}
        />
      )}
      {coding && coding.kind !== "database" && (
        <QuestionEditor
          open
          onClose={() => setCoding(null)}
          roundId={round.id}
          question={coding.question}
          kind="coding"
          readOnly={locked}
        />
      )}
      <ImportModal open={importing} onClose={() => setImporting(false)} roundId={round.id} onImported={refresh} />
      <BankModal open={banking} onClose={() => setBanking(false)} roundId={round.id} onAdded={refresh} />
    </section>
  );
}

function AddBar({ onAdd, empty }) {
  return (
    <div
      className={clsx(
        "mt-3 rounded-card border border-dashed border-field/60 p-2",
        empty && "bg-surface/60 px-4 py-8 text-center sm:px-8",
      )}
    >
      {empty && (
        <>
          <p className="text-headline">Add the first question</p>
          <p className="mx-auto mt-1 mb-5 max-w-md text-[14px] text-ink-2">
            Mix choice questions with coding, SQL and pandas problems in the same test.
          </p>
        </>
      )}
      <div className={clsx("flex flex-wrap gap-1.5", empty && "mx-auto max-w-3xl justify-center")}>
        {ADD.map(({ kind, label, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            onClick={() => onAdd(kind)}
            className="flex h-11 grow items-center justify-center gap-2 rounded-[14px] bg-fill/60 px-4 text-[14px] font-medium whitespace-nowrap text-ink transition-colors hover:bg-fill-2 active:scale-[0.98] sm:grow-0"
          >
            <Icon className="size-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function QuestionItem({ question, index, locked, editing, roundId, onEdit, onDone, onSaved, onDuplicate, onDelete, onDrop }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={question}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ scale: 1.01, zIndex: 10 }}
      className="list-none"
    >
      {editing ? (
        <ChoiceEditor
          roundId={roundId}
          number={index + 1}
          question={question}
          onCancel={onDone}
          onSaved={async () => {
            await onSaved();
            onDone();
          }}
        />
      ) : (
        <QuestionPreview
          question={question}
          number={index + 1}
          locked={locked}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onGrab={(e) => controls.start(e)}
        />
      )}
    </Reorder.Item>
  );
}

function QuestionPreview({ question: q, number, locked, onEdit, onDuplicate, onDelete, onGrab }) {
  const isCoding = isProblem(q);
  const samples = isCoding ? q.test_cases.filter((c) => c.is_sample).length : 0;
  return (
    <article className="group relative rounded-card bg-surface shadow-card transition-shadow hover:shadow-lift">
      <div className="flex items-center gap-2 px-5 pt-4 sm:px-6">
        <span className="text-[13px] font-semibold tabular-nums text-ink-3">{number}</span>
        <span
          className={clsx(
            "rounded-full px-2 py-0.5 text-[12px] font-medium",
            isCoding ? "bg-success-soft text-success" : "bg-fill text-ink-2",
          )}
        >
          {KIND_LABEL[q.kind]}
        </span>
        <span className="text-[13px] tabular-nums text-ink-2">
          {plural(Number(q.marks), "mark")}
          {Number(q.negative_marks) > 0 && ` · −${Number(q.negative_marks)} if wrong`}
        </span>
        {!locked && (
          <div className="ml-auto flex items-center gap-0.5 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            <IconButton label="Duplicate" size="sm" onClick={onDuplicate}>
              <Copy className="size-4" />
            </IconButton>
            <IconButton label="Delete" size="sm" className="hover:!text-danger" onClick={onDelete}>
              <Trash2 className="size-4" />
            </IconButton>
            <button
              type="button"
              onPointerDown={onGrab}
              className="grid size-8 cursor-grab touch-none place-items-center rounded-full text-ink-3 transition-colors hover:bg-fill hover:text-ink active:cursor-grabbing"
              aria-label="Drag to reorder"
            >
              <GripVertical className="size-4" />
            </button>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onEdit}
        disabled={locked && !isCoding}
        className="block w-full px-5 pt-2 pb-5 text-left disabled:cursor-default sm:px-6"
      >
        {q.title && <span className="mb-1 block text-headline">{q.title}</span>}
        <span
          className={clsx(
            "block whitespace-pre-line break-words text-[16px] leading-6",
            isCoding ? "line-clamp-2 text-ink-2" : "line-clamp-4",
          )}
        >
          {q.body}
        </span>
        {isCoding ? (
          <span className="mt-3 flex flex-wrap gap-1.5 text-[12px] text-ink-2">
            {q.languages.map((l) => (
              <span key={l} className="rounded-md bg-fill px-1.5 py-0.5 font-mono">
                {l}
              </span>
            ))}
            <span className="py-0.5">
              {plural(samples, "sample test")} · {q.test_cases.length - samples} hidden
            </span>
          </span>
        ) : (
          <span className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {q.options.map((o) => {
              const correct = q.correct_options.includes(o.id);
              return (
                <span
                  key={o.id}
                  className={clsx(
                    "flex min-w-0 items-start gap-2.5 rounded-xl px-3 py-2 text-[14px] leading-5",
                    correct ? "bg-success-soft font-medium text-success" : "bg-fill/50 text-ink-2",
                  )}
                >
                  <span
                    className={clsx(
                      "mt-px grid size-[18px] shrink-0 place-items-center border-[1.5px]",
                      q.kind === "mcq_multi" ? "rounded-[5px]" : "rounded-full",
                      correct ? "border-success bg-success text-white" : "border-field/60",
                    )}
                  >
                    {correct && <Check className="size-3" strokeWidth={3.5} />}
                  </span>
                  <span className="min-w-0 break-words">{o.text}</span>
                </span>
              );
            })}
          </span>
        )}
      </button>
    </article>
  );
}

function ChoiceEditor({ roundId, number, question, initialKind, onCancel, onSaved }) {
  const [draft, setDraft] = useState(() => (question ? fromQuestion(question) : blankChoice(initialKind)));
  const [errors, setErrors] = useState({});
  const [focusId, setFocusId] = useState(null);
  const inputs = useRef({});

  useEffect(() => {
    if (focusId) {
      inputs.current[focusId]?.focus();
      setFocusId(null);
    }
  }, [focusId, draft.options]);

  const set = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };
  const nextId = (taken) => [...LETTERS].find((l) => !taken.some((o) => o.id === l)) ?? String(Date.now());

  const insertAfter = (index, texts) => {
    const options = [...draft.options];
    const fresh = [];
    for (const text of texts) {
      if (options.length >= MAX_OPTIONS) break;
      const option = { id: nextId([...options]), text };
      options.splice(index + 1 + fresh.length, 0, option);
      fresh.push(option);
    }
    set({ options });
    if (fresh.length) setFocusId(fresh[fresh.length - 1].id);
  };

  const removeOption = (id) => {
    const index = draft.options.findIndex((o) => o.id === id);
    set({
      options: draft.options.filter((o) => o.id !== id),
      correct_options: draft.correct_options.filter((c) => c !== id),
    });
    const previous = draft.options[index - 1] ?? draft.options[index + 1];
    if (previous) setFocusId(previous.id);
  };

  const toggleCorrect = (id) => {
    const on = draft.correct_options.includes(id);
    set({
      correct_options:
        draft.kind === "mcq_single"
          ? [id]
          : on
            ? draft.correct_options.filter((c) => c !== id)
            : [...draft.correct_options, id],
    });
  };

  const save = useMutation({
    mutationFn: (payload) =>
      question ? api.patch(`/hr/questions/${question.id}/`, payload) : api.post("/hr/questions/", payload),
    onSuccess: async () => {
      await onSaved();
      toast.success(question ? "Question saved" : "Question added");
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        setErrors(
          Object.fromEntries(
            ["body", "options", "correct_options", "marks", "negative_marks"]
              .map((k) => [k, e.fieldError(k)])
              .filter(([, v]) => v),
          ),
        );
      }
      toast.error(errorMessage(e));
    },
  });

  const submit = () => {
    const options = draft.options
      .map((o) => ({ ...o, text: o.text.trim() }))
      .filter((o) => o.text || draft.correct_options.includes(o.id));
    const correct = draft.correct_options.filter((c) => options.some((o) => o.id === c));
    const next = {};
    if (!draft.body.trim()) next.body = "Write the question.";
    if (options.filter((o) => o.text).length < 2) next.options = "Add at least two options.";
    else if (options.some((o) => !o.text)) next.options = "The correct option needs text.";
    else if (!correct.length) next.options = "Click the circle next to the correct answer.";
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate({
      round: roundId,
      kind: draft.kind,
      title: "",
      body: draft.body.trim(),
      options,
      correct_options: correct,
      marks: draft.marks || "0",
      negative_marks: draft.negative_marks || "0",
      languages: [],
      starter_code: {},
      test_cases: [],
    });
  };

  const multi = draft.kind === "mcq_multi";
  return (
    <div
      className="rounded-card bg-surface p-5 shadow-lift ring-2 ring-accent/70 sm:p-6"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          submit();
        } else if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-semibold tabular-nums text-ink-3">{number}</span>
        <Segmented
          size="sm"
          value={draft.kind}
          onChange={(kind) =>
            set({
              kind,
              correct_options: kind === "mcq_single" ? draft.correct_options.slice(0, 1) : draft.correct_options,
            })
          }
          options={[
            { value: "mcq_single", label: "Single answer" },
            { value: "mcq_multi", label: "Multiple answers" },
          ]}
        />
      </div>

      <Textarea
        label="Question"
        value={draft.body}
        onChange={(e) => set({ body: e.target.value })}
        error={errors.body}
        minRows={2}
        autoFocus
      />

      <div className="mt-5 mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[14px] font-semibold">Options</span>
        <span className="text-right text-[12px] text-ink-2">
          {multi ? "Tick every correct answer" : "Click the circle next to the correct answer"}
        </span>
      </div>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {draft.options.map((option, i) => {
            const correct = draft.correct_options.includes(option.id);
            return (
              <motion.div
                key={option.id}
                layout="position"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="flex items-center gap-2 sm:gap-3"
              >
                <button
                  type="button"
                  onClick={() => toggleCorrect(option.id)}
                  aria-label={correct ? `Option ${i + 1} is correct` : `Mark option ${i + 1} correct`}
                  aria-pressed={correct}
                  className={clsx(
                    "grid size-9 shrink-0 place-items-center border-[1.5px] transition-[background-color,border-color,color] duration-150",
                    multi ? "rounded-[10px]" : "rounded-full",
                    correct
                      ? "border-success bg-success text-white"
                      : "border-field/60 text-transparent hover:border-success/70 hover:text-success/50",
                  )}
                >
                  <Check className="size-4" strokeWidth={3} />
                </button>
                <Input
                  ref={(el) => {
                    inputs.current[option.id] = el;
                  }}
                  dense
                  label={`Option ${i + 1}`}
                  value={option.text}
                  containerClassName="min-w-0 flex-1"
                  onChange={(e) =>
                    set({ options: draft.options.map((o) => (o.id === option.id ? { ...o, text: e.target.value } : o)) })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (option.text.trim()) {
                        const after = draft.options[i + 1];
                        if (after && !after.text.trim()) setFocusId(after.id);
                        else insertAfter(i, [""]);
                      }
                    } else if (e.key === "Backspace" && !option.text && draft.options.length > 2) {
                      e.preventDefault();
                      removeOption(option.id);
                    }
                  }}
                  onPaste={(e) => {
                    const lines = e.clipboardData
                      .getData("text")
                      .split(/\r?\n/)
                      .map(cleanOption)
                      .filter(Boolean);
                    if (lines.length < 2) return;
                    e.preventDefault();
                    const [first, ...rest] = lines;
                    const options = draft.options.map((o) =>
                      o.id === option.id ? { ...o, text: option.text ? `${option.text}${first}` : first } : o,
                    );
                    // Fill the empty options below first, then add new ones.
                    const pending = [...rest];
                    const filled = options.map((o, j) =>
                      j > i && !o.text.trim() && pending.length ? { ...o, text: pending.shift() } : o,
                    );
                    const created = [];
                    for (const text of pending) {
                      if (filled.length + created.length >= MAX_OPTIONS) break;
                      created.push({ id: nextId([...filled, ...created]), text });
                    }
                    set({ options: [...filled, ...created] });
                  }}
                />
                <IconButton
                  label={`Remove option ${i + 1}`}
                  size="sm"
                  disabled={draft.options.length <= 2}
                  onClick={() => removeOption(option.id)}
                >
                  <X className="size-4" />
                </IconButton>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      {errors.options && <p className="mt-2 pl-11 text-[13px] text-danger sm:pl-12">{errors.options}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 pl-11 sm:pl-12">
        {draft.options.length < MAX_OPTIONS && (
          <button
            type="button"
            onClick={() => insertAfter(draft.options.length - 1, [""])}
            className="flex h-8 items-center gap-1.5 text-[14px] font-medium text-accent hover:underline"
          >
            <Plus className="size-4" /> Add option
          </button>
        )}
        <span className="text-[12px] text-ink-3 max-sm:hidden">Enter adds another · paste a list to add several</span>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
        <Input
          dense
          label="Marks"
          type="number"
          min={0}
          step="0.5"
          value={draft.marks}
          onChange={(e) => set({ marks: e.target.value })}
          error={errors.marks}
          containerClassName="w-24"
        />
        <Input
          dense
          label="If wrong (−)"
          type="number"
          min={0}
          step="0.25"
          value={draft.negative_marks}
          onChange={(e) => set({ negative_marks: e.target.value })}
          error={errors.negative_marks}
          containerClassName="w-32"
        />
        <div className="ml-auto flex items-center gap-2">
          <span className="mr-1 text-[12px] text-ink-3 max-md:hidden">
            <kbd className="kbd">{MOD_KEY}</kbd> <kbd className="kbd">↵</kbd> to save
          </span>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            {question ? "Save" : "Add question"}
          </Button>
        </div>
      </div>
    </div>
  );
}
