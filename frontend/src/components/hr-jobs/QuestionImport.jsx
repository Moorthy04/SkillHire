import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { AlertCircle, Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button, FilterSelect, Input, Modal, SearchField, Segmented, Skeleton, Textarea } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { plural } from "@/lib/format";

import { LIBRARY } from "./library";
import { isProblem } from "@/lib/languages";

const KIND = { mcq_single: "Single answer", mcq_multi: "Multiple answers", coding: "Coding" };
const IDS = "abcdefghijklmnopqrstuvwxyz";

const EXAMPLE = `What is 15% of 240?
A. 32
B. 36
C. 38
D. 42
ANSWER: B

Which of these are immutable in Python?
A. list
B. tuple
C. str
D. dict
ANSWER: B, C`;

const OPTION_LINE = /^\s*\(?([A-Za-z])[.)]\s+(.+)$/;
const ANSWER_LINE = /^\s*(?:answer|ans)\s*[:\-–]\s*(.*?)\s*$/i;

/**
 * Reads questions in the Aiken format that Moodle and most test platforms export:
 * the question, lettered options, then an "ANSWER:" line. "ANSWER: B, C" marks several answers.
 */
export function parseQuestions(text, marks) {
  const questions = [];
  const errors = [];
  let block = [];
  const finish = (answer) => {
    const number = questions.length + errors.length + 1;
    const body = [];
    const options = [];
    for (const raw of block) {
      const line = raw.trim();
      if (!line) {
        if (!options.length && body.length) body.push("");
        continue;
      }
      const match = raw.match(OPTION_LINE);
      if (match && body.some(Boolean)) options.push({ letter: match[1].toLowerCase(), text: match[2].trim() });
      else if (options.length) options[options.length - 1].text += ` ${line}`;
      else body.push(line);
    }
    const letters = answer
      .toLowerCase()
      .split(/[\s,;&/]+|\band\b/)
      .filter((l) => /^[a-z]$/.test(l));
    const ids = Object.fromEntries(options.map((o, i) => [o.letter, IDS[i]]));
    const correct = [...new Set(letters.map((l) => ids[l]).filter(Boolean))];
    const question = body.join("\n").trim();
    if (!question) errors.push(`Question ${number} has no question text.`);
    else if (options.length < 2) errors.push(`Question ${number} needs at least two lettered options, like “A. …”.`);
    else if (!letters.length || correct.length !== letters.length)
      errors.push(`Question ${number}: the answer “${answer || "blank"}” doesn't match its options.`);
    else
      questions.push({
        kind: correct.length > 1 ? "mcq_multi" : "mcq_single",
        title: "",
        body: question,
        options: options.map((o, i) => ({ id: IDS[i], text: o.text })),
        correct_options: correct,
        marks: marks || "1",
        negative_marks: "0",
        languages: [],
        starter_code: {},
        test_cases: [],
      });
  };
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(ANSWER_LINE);
    if (match) {
      finish(match[1]);
      block = [];
    } else {
      block.push(line);
    }
  }
  if (block.some((l) => l.trim()))
    errors.push(`Question ${questions.length + errors.length + 1} has no “ANSWER:” line yet.`);
  return { questions, errors };
}

export function ImportModal({ open, onClose, roundId, onImported }) {
  const [text, setText] = useState("");
  const [marks, setMarks] = useState("1");
  useEffect(() => {
    if (open) {
      setText("");
      setMarks("1");
    }
  }, [open]);
  const parsed = useMemo(() => parseQuestions(text, marks), [text, marks]);

  const add = useMutation({
    mutationFn: () => api.post("/hr/questions/bulk/", { round: roundId, questions: parsed.questions }),
    onSuccess: async (created) => {
      await onImported();
      toast.success(`${plural(created.length, "question")} added`);
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const count = parsed.questions.length;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Paste questions"
      description="Paste from a document or a quiz export. Each question is followed by its lettered options and an answer line."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!count || parsed.errors.length > 0} loading={add.isPending} onClick={() => add.mutate()}>
            {count ? `Add ${plural(count, "question")}` : "Add questions"}
          </Button>
        </>
      }
    >
      <div className="grid gap-5 pb-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Textarea
            label="Questions"
            value={text}
            onChange={(e) => setText(e.target.value)}
            minRows={14}
            className="max-h-[46vh] font-mono text-[14px] leading-[22px]"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Input
              dense
              label="Marks each"
              type="number"
              min={0}
              step="0.5"
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              containerClassName="w-32"
            />
            {!text && (
              <Button variant="ghost" size="sm" onClick={() => setText(EXAMPLE)}>
                Try the example
              </Button>
            )}
          </div>
        </div>

        <div className="min-w-0">
          {!text.trim() ? (
            <div className="rounded-2xl bg-fill/60 p-5">
              <div className="text-[14px] font-semibold">Format</div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-surface p-4 font-mono text-[13px] leading-[20px] text-ink-2 shadow-card scrollbar-thin">
                {EXAMPLE}
              </pre>
              <ul className="mt-4 space-y-1.5 text-[13px] leading-5 text-ink-2">
                <li>Options start with a letter: “A.” or “A)”.</li>
                <li>List several letters to mark more than one correct answer.</li>
                <li>Leave a blank line between questions if you like. It's optional.</li>
              </ul>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[14px]">
                <span
                  className={clsx(
                    "grid size-5 place-items-center rounded-full text-white",
                    parsed.errors.length ? "bg-warning" : "bg-success",
                  )}
                >
                  {parsed.errors.length ? (
                    <AlertCircle className="size-3.5" strokeWidth={2.5} />
                  ) : (
                    <Check className="size-3" strokeWidth={3.5} />
                  )}
                </span>
                <span className="font-semibold">{plural(count, "question")} ready</span>
                {parsed.errors.length > 0 && (
                  <span className="text-ink-2">· {plural(parsed.errors.length, "to fix", "to fix")}</span>
                )}
              </div>
              {parsed.errors.length > 0 && (
                <ul className="space-y-1 rounded-2xl bg-warning-soft p-4 text-[13px] leading-5 text-warning">
                  {parsed.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <ol className="max-h-[46vh] space-y-2 overflow-y-auto overscroll-contain pr-1 scrollbar-thin">
                {parsed.questions.map((q, i) => (
                  <li key={i} className="rounded-2xl bg-fill/50 p-4">
                    <div className="flex gap-2 text-[14px] leading-5">
                      <span className="font-semibold tabular-nums text-ink-3">{i + 1}</span>
                      <span className="min-w-0 whitespace-pre-line break-words font-medium">{q.body}</span>
                    </div>
                    <ul className="mt-2 space-y-1 pl-5 text-[13px] leading-[18px]">
                      {q.options.map((o) => (
                        <li
                          key={o.id}
                          className={clsx(
                            "flex items-start gap-1.5 break-words",
                            q.correct_options.includes(o.id) ? "font-medium text-success" : "text-ink-2",
                          )}
                        >
                          {q.correct_options.includes(o.id) ? (
                            <Check className="mt-px size-3.5 shrink-0" strokeWidth={3} />
                          ) : (
                            <span className="w-3.5 shrink-0" />
                          )}
                          <span className="min-w-0">{o.text}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function answerSummary(q) {
  if (isProblem(q)) return `${q.languages.join(", ")} · ${plural(q.test_cases.length, "test")}`;
  const correct = q.options.filter((o) => q.correct_options.includes(o.id)).map((o) => o.text);
  return `Answer: ${correct.join(", ")}`;
}

export function BankModal({ open, onClose, roundId, onAdded }) {
  const [tab, setTab] = useState("library");
  const [setKey, setSetKey] = useState(LIBRARY[0].key);
  const [selected, setSelected] = useState(() => new Map());
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");

  useEffect(() => {
    if (open) {
      setSelected(new Map());
      setSearch("");
    }
  }, [open]);

  const mine = useQuery({
    queryKey: ["hr", "bank", roundId],
    queryFn: () => api.get(`/hr/questions/bank/?exclude_round=${roundId}`),
    enabled: open,
  });

  const rows = useMemo(() => {
    if (tab === "library") {
      const set = LIBRARY.find((s) => s.key === setKey) ?? LIBRARY[0];
      return set.questions.map((q, i) => ({ key: `${set.key}-${i}`, question: q }));
    }
    const term = search.trim().toLowerCase();
    return (mine.data ?? [])
      .filter((q) => kind === "all" || (kind === "coding" ? isProblem(q) : !isProblem(q)))
      .filter((q) => !term || `${q.title} ${q.body}`.toLowerCase().includes(term))
      .map((q) => ({ key: `mine-${q.id}`, question: q, source: `${q.source.job} · ${q.source.round}` }));
  }, [tab, setKey, mine.data, search, kind]);

  const toggle = (row) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(row.key)) next.delete(row.key);
      else next.set(row.key, row.question);
      return next;
    });
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.key));

  const add = useMutation({
    mutationFn: () => api.post("/hr/questions/bulk/", { round: roundId, questions: [...selected.values()] }),
    onSuccess: async (created) => {
      await onAdded();
      toast.success(`${plural(created.length, "question")} added`);
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Question bank"
      footer={
        <>
          {selected.size > 0 && (
            <button
              type="button"
              onClick={() => setSelected(new Map())}
              className="mr-auto self-center text-[14px] font-medium text-ink-2 hover:text-ink"
            >
              Clear {selected.size} selected
            </button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!selected.size} loading={add.isPending} onClick={() => add.mutate()}>
            {selected.size ? `Add ${plural(selected.size, "question")}` : "Add questions"}
          </Button>
        </>
      }
    >
      <div className="pb-1">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "library", label: "SkillHire library" },
            { value: "mine", label: "Your questions", count: mine.data?.length },
          ]}
        />

        <div className={clsx("mt-5", tab === "library" && "grid gap-5 md:grid-cols-[210px_minmax(0,1fr)]")}>
          {tab === "library" ? (
            <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 scrollbar-thin md:mx-0 md:flex-col md:overflow-visible md:p-0">
              {LIBRARY.map((set) => {
                const picked = set.questions.filter((_, i) => selected.has(`${set.key}-${i}`)).length;
                return (
                  <button
                    key={set.key}
                    type="button"
                    onClick={() => setSetKey(set.key)}
                    className={clsx(
                      "flex h-10 shrink-0 items-center justify-between gap-3 rounded-xl px-3 text-left text-[14px] transition-colors",
                      setKey === set.key ? "bg-fill font-semibold text-ink" : "text-ink-2 hover:bg-fill/60 hover:text-ink",
                    )}
                  >
                    <span className="whitespace-nowrap">{set.label}</span>
                    <span
                      className={clsx(
                        "min-w-6 rounded-full px-1.5 text-center text-[12px] tabular-nums",
                        picked ? "bg-accent font-semibold text-white" : "text-ink-3",
                      )}
                    >
                      {picked || set.questions.length}
                    </span>
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <SearchField value={search} onChange={setSearch} placeholder="Search your questions" className="w-full sm:w-72" />
              <FilterSelect
                label="Type"
                value={kind}
                onChange={setKind}
                options={[
                  { value: "all", label: "All types" },
                  { value: "choice", label: "Choice questions" },
                  { value: "coding", label: "Coding problems" },
                ]}
              />
            </div>
          )}

          <div className="min-w-0">
            {tab === "mine" && mine.isPending ? (
              <div role="status" aria-label="Loading">
                <div className="mb-2 flex h-5 items-center justify-between px-1">
                  <Skeleton className="h-3 w-20 !rounded-full" />
                  <Skeleton className="h-3 w-16 !rounded-full" />
                </div>
                <ul className="space-y-1 pr-1">
                  {[
                    ["w-[90%]", "w-3/5", "w-36"],
                    ["w-4/5", null, "w-28"],
                    ["w-full", "w-2/5", "w-40"],
                    ["w-3/4", null, "w-32"],
                  ].map(([first, second, meta], i) => (
                    <li key={i} className="flex items-start gap-3 rounded-2xl p-3">
                      <span className="mt-0.5 size-[22px] shrink-0 rounded-[7px] border-[1.5px] border-field/70 bg-surface" />
                      <span className="min-w-0 flex-1">
                        <span className="flex h-[21px] items-center">
                          <Skeleton className={clsx("h-3.5 !rounded-full", first)} />
                        </span>
                        {second && (
                          <span className="flex h-[21px] items-center">
                            <Skeleton className={clsx("h-3.5 !rounded-full", second)} />
                          </span>
                        )}
                        <span className="mt-1 flex h-5 items-center">
                          <Skeleton className={clsx("h-3 !rounded-full", meta)} />
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-2xl bg-fill/50 px-6 py-12 text-center text-[14px] text-ink-2">
                {tab === "mine" && !mine.data?.length
                  ? "Questions you write for other rounds will show up here, ready to reuse."
                  : "Nothing matches that search."}
              </div>
            ) : (
              <>
                <div className="mb-2 flex items-center justify-between px-1 text-[13px] text-ink-2">
                  <span>{plural(rows.length, "question")}</span>
                  <button
                    type="button"
                    className="font-medium text-accent hover:underline"
                    onClick={() =>
                      setSelected((current) => {
                        const next = new Map(current);
                        for (const r of rows) {
                          if (allOn) next.delete(r.key);
                          else next.set(r.key, r.question);
                        }
                        return next;
                      })
                    }
                  >
                    {allOn ? "Deselect all" : "Select all"}
                  </button>
                </div>
                <ul className="max-h-[52vh] space-y-1 overflow-y-auto overscroll-contain pr-1 scrollbar-thin">
                  {rows.map((row) => {
                    const on = selected.has(row.key);
                    const q = row.question;
                    return (
                      <li key={row.key}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          onClick={() => toggle(row)}
                          className={clsx(
                            "flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors",
                            on ? "bg-accent-soft/60" : "hover:bg-fill/60",
                          )}
                        >
                          <span
                            className={clsx(
                              "mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-[7px] border-[1.5px] transition-colors",
                              on ? "border-accent bg-accent text-white" : "border-field/70 bg-surface",
                            )}
                          >
                            {on && <Check className="size-3.5" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-3 block whitespace-pre-line break-words text-[15px] leading-[21px]">
                              {q.title || q.body}
                            </span>
                            <span className="mt-1 flex flex-wrap gap-x-1.5 text-[13px] leading-5 text-ink-2">
                              <span className="font-medium text-ink">{KIND[q.kind]}</span>
                              <span aria-hidden>·</span>
                              <span className="min-w-0 break-words">{answerSummary(q)}</span>
                              {row.source && (
                                <>
                                  <span aria-hidden>·</span>
                                  <span className="text-ink-3">{row.source}</span>
                                </>
                              )}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
