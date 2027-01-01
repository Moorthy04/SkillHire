import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { AlertTriangle, Check, CheckCircle2, Eye, EyeOff, Play, Plus, Table2, Trash2, Wand2, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { COLUMN_TYPES, DataTable, parseResult, parseTables } from "@/components/candidate/DataTable";
import { Badge, Button, Checkbox, IconButton, Input, Modal, Select, Textarea } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { starterFor } from "@/lib/languages";

import { CodeEditor } from "./CodeEditor";
import { useRunnerStatus } from "./QuestionEditor";

const ENGINE_ORDER = ["mysql", "postgresql", "mssql", "oracle", "sqlite", "pandas"];
const ENGINE_FALLBACK = {
  mysql: "MySQL",
  postgresql: "PostgreSQL",
  mssql: "MS SQL Server",
  oracle: "Oracle",
  sqlite: "SQLite",
  pandas: "Pandas",
};
const TYPE_OPTIONS = Object.entries(COLUMN_TYPES).map(([value, label]) => ({ value, label }));
const NAME = /^[a-z][a-z0-9_]{0,29}$/;

let seq = 0;
const uid = () => `k${++seq}`;

/* Tables and columns carry client-side ids, so renaming or reordering them never loses a test case's data. */
function table(name, columns) {
  return { _id: uid(), name, columns: columns.map(([n, type]) => ({ _id: uid(), name: n, type })) };
}

function blankCase(schema, sample) {
  return {
    _id: uid(),
    tables: Object.fromEntries(schema.map((t) => [t._id, []])),
    expected: { columns: [""], rows: [] },
    is_sample: sample,
    weight: 1,
  };
}

function blank() {
  const schema = [
    table("employees", [
      ["id", "integer"],
      ["name", "text"],
      ["salary", "decimal"],
    ]),
  ];
  return {
    title: "",
    body: "",
    marks: "10",
    time_limit_seconds: "5",
    languages: [...ENGINE_ORDER],
    order_matters: false,
    schema,
    test_cases: [blankCase(schema, true), blankCase(schema, false)],
  };
}

function fromQuestion(q) {
  const schema = (q.schema ?? []).map((t) => table(t.name, t.columns.map((c) => [c.name, c.type])));
  return {
    title: q.title,
    body: q.body,
    marks: String(Number(q.marks)),
    time_limit_seconds: String(q.time_limit_seconds),
    languages: q.languages,
    order_matters: q.order_matters,
    schema,
    test_cases: q.test_cases.map((c) => {
      const data = parseTables(c.input);
      const expected = parseResult(c.expected_output) ?? { columns: [""], rows: [] };
      return {
        _id: uid(),
        tables: Object.fromEntries(
          schema.map((t) => [
            t._id,
            (data[t.name] ?? []).map((row) => Object.fromEntries(t.columns.map((col, i) => [col._id, cellText(row[i])]))),
          ]),
        ),
        expected: { columns: expected.columns.map(String), rows: expected.rows.map((r) => r.map(cellText)) },
        is_sample: c.is_sample,
        weight: c.weight,
      };
    }),
  };
}

const cellText = (v) => (v === null || v === undefined ? "" : String(v));
const cellValue = (v) => (v === "" ? null : v);

/** The API's shapes: schema as names and types, each case's data and expected result as JSON. */
function toApi(draft) {
  const schema = draft.schema.map((t) => ({
    name: t.name.trim(),
    columns: t.columns.map((c) => ({ name: c.name.trim(), type: c.type })),
  }));
  const cases = draft.test_cases.map((c) => ({
    input: JSON.stringify({
      tables: Object.fromEntries(
        draft.schema.map((t) => [
          t.name.trim(),
          (c.tables[t._id] ?? []).map((row) => t.columns.map((col) => cellValue(row[col._id] ?? ""))),
        ]),
      ),
    }),
    expected_output: JSON.stringify({
      columns: c.expected.columns.map((x) => x.trim()),
      rows: c.expected.rows.map((r) => r.map(cellValue)),
    }),
    is_sample: c.is_sample,
    weight: c.weight,
  }));
  return { schema, cases };
}

export function DatabaseQuestionEditor({ open, onClose, roundId, question, readOnly }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(blank);
  const [errors, setErrors] = useState({});
  const runner = useRunnerStatus();
  const labels = { ...ENGINE_FALLBACK, ...(runner.data?.engine_labels ?? {}) };
  const engineReady = runner.data?.engines ?? {};

  useEffect(() => {
    if (open) {
      setDraft(question ? fromQuestion(question) : blank());
      setErrors({});
    }
  }, [open, question]);

  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: typeof value === "function" ? value(d[key]) : value }));
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  const validate = () => {
    const e = {};
    if (!draft.body.trim()) e.body = "Describe the problem.";
    if (!draft.languages.length) e.languages = "Allow at least one database.";
    const names = new Set();
    for (const t of draft.schema) {
      if (!NAME.test(t.name.trim())) e.schema = `Table “${t.name}”: lowercase letters, digits and _, starting with a letter.`;
      else if (names.has(t.name.trim())) e.schema = `Two tables are called “${t.name}”.`;
      names.add(t.name.trim());
      for (const c of t.columns)
        if (!NAME.test(c.name.trim())) e.schema = `${t.name}.${c.name || "(blank)"}: lowercase letters, digits and _.`;
      if (!t.columns.length) e.schema = `Table “${t.name}” needs a column.`;
    }
    if (!draft.schema.length) e.schema = "Add at least one table.";
    if (!draft.test_cases.length) e.test_cases = "Add at least one test case.";
    else if (draft.test_cases.some((c) => c.expected.columns.some((x) => !x.trim())))
      e.test_cases = "Every expected result needs named columns. Run a reference answer to fill them in.";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const save = useMutation({
    mutationFn: () => {
      const { schema, cases } = toApi(draft);
      const payload = {
        round: roundId,
        kind: "database",
        title: draft.title.trim(),
        body: draft.body.trim(),
        marks: draft.marks || "0",
        negative_marks: "0",
        options: [],
        correct_options: [],
        languages: ENGINE_ORDER.filter((l) => draft.languages.includes(l)),
        starter_code: {},
        schema,
        order_matters: draft.order_matters,
        time_limit_seconds: Number(draft.time_limit_seconds) || 5,
        test_cases: cases,
      };
      return question ? api.patch(`/hr/questions/${question.id}/`, payload) : api.post("/hr/questions/", payload);
    },
    onSuccess: () => {
      toast.success(question ? "Problem updated" : "Problem added");
      qc.invalidateQueries({ queryKey: ["hr", "round", roundId] });
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const next = {};
        for (const key of ["body", "languages", "schema", "test_cases", "marks", "title", "time_limit_seconds"]) {
          const msg = e.fieldError(key);
          if (msg) next[key] = msg;
        }
        setErrors(next);
      }
      toast.error(errorMessage(e));
    },
  });

  /* Schema edits. Rows are keyed by column id, so only adding a table needs the cases touched. */
  const updateTable = (id, patch) =>
    set("schema", (schema) => schema.map((t) => (t._id === id ? { ...t, ...patch } : t)));
  const addTable = () => {
    const t = table(`table${draft.schema.length + 1}`, [["id", "integer"]]);
    setDraft((d) => ({
      ...d,
      schema: [...d.schema, t],
      test_cases: d.test_cases.map((c) => ({ ...c, tables: { ...c.tables, [t._id]: [] } })),
    }));
  };
  const removeTable = (id) => set("schema", (schema) => schema.filter((t) => t._id !== id));
  const updateCase = (id, patch) =>
    set("test_cases", (cases) => cases.map((c) => (c._id === id ? { ...c, ...patch } : c)));

  const chosen = ENGINE_ORDER.filter((l) => draft.languages.includes(l));
  const cantRun = runner.data ? chosen.filter((l) => engineReady[l] === false) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={readOnly ? "Database problem" : question ? "Edit database problem" : "New database problem"}
      description={
        readOnly
          ? "This round has started, so its questions are locked."
          : "Define the tables once: the same problem runs on every database you allow, and in pandas."
      }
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
              {question ? "Save changes" : "Add problem"}
            </Button>
          </>
        )
      }
    >
      <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-7 border-0 p-0">
        <Input label="Problem title" value={draft.title} onChange={(e) => set("title", e.target.value)} error={errors.title} />
        <Textarea
          label="Problem statement"
          value={draft.body}
          onChange={(e) => set("body", e.target.value)}
          error={errors.body}
          minRows={5}
          required
          hint="Say which columns the result needs, with their names, and whether rows must be in a particular order."
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Marks"
            type="number"
            min={0}
            value={draft.marks}
            onChange={(e) => set("marks", e.target.value)}
            error={errors.marks}
          />
          <Input
            label="Time limit per test (seconds)"
            type="number"
            min={1}
            max={15}
            value={draft.time_limit_seconds}
            onChange={(e) => set("time_limit_seconds", e.target.value)}
            error={errors.time_limit_seconds}
          />
          <div className="flex items-end pb-2">
            <Checkbox
              checked={draft.order_matters}
              onChange={(v) => set("order_matters", v)}
              label="Row order matters"
            />
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-headline">Databases candidates can use</span>
            {!readOnly && (
              <span className="flex gap-1 text-[13px]">
                <button
                  type="button"
                  className="rounded-md px-2 py-1 font-medium text-accent hover:bg-accent-soft focus-ring"
                  onClick={() => set("languages", [...ENGINE_ORDER])}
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
          <div className="flex flex-wrap gap-2">
            {ENGINE_ORDER.map((key) => {
              const on = draft.languages.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => set("languages", on ? draft.languages.filter((l) => l !== key) : [...draft.languages, key])}
                  className={clsx(
                    "flex h-9 items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium transition-colors",
                    on ? "border-accent bg-accent-soft text-accent" : "border-hairline text-ink-2 hover:bg-fill",
                  )}
                >
                  {on && <Check className="size-3.5" strokeWidth={3} />}
                  {labels[key]}
                  {engineReady[key] === false && (
                    <span
                      title="This server has no sandbox for it yet"
                      aria-label="(no sandbox on this server yet)"
                      className="size-1.5 rounded-full bg-warning"
                    />
                  )}
                </button>
              );
            })}
          </div>
          {errors.languages && <p className="mt-2 text-[13px] text-danger">{errors.languages}</p>}
          {cantRun.length > 0 && (
            <p className="mt-3 flex gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-[13px] leading-5 text-ink">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              <span>
                {cantRun.map((l) => labels[l]).join(", ")} {cantRun.length === 1 ? "has" : "have"} no sandbox on this
                server yet, so candidates who pick {cantRun.length === 1 ? "it" : "them"} will see an error. Your
                administrator can start SkillHire&apos;s bundled SQL and pandas sandboxes.
              </span>
            </p>
          )}
        </div>

        <SchemaEditor
          schema={draft.schema}
          error={errors.schema}
          readOnly={readOnly}
          onTable={updateTable}
          onAdd={addTable}
          onRemove={removeTable}
        />

        <div>
          <div className="mb-1 text-headline">Test cases</div>
          <p className="mb-3 text-[13px] text-ink-2">
            Each case fills the tables with rows; the answer must return the expected result. Leave a cell empty for
            NULL. Sample cases are shown to candidates; hidden ones decide the score.
          </p>
          <div className="space-y-4">
            {draft.test_cases.map((c, i) => (
              <CaseEditor
                key={c._id}
                number={i + 1}
                value={c}
                schema={draft.schema}
                canRemove={draft.test_cases.length > 1}
                readOnly={readOnly}
                onChange={(patch) => updateCase(c._id, patch)}
                onRemove={() => set("test_cases", (cases) => cases.filter((x) => x._id !== c._id))}
              />
            ))}
          </div>
          {errors.test_cases && <p className="mt-2 text-[13px] text-danger">{errors.test_cases}</p>}
          {!readOnly && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              icon={<Plus className="size-4" />}
              onClick={() => set("test_cases", (cases) => [...cases, blankCase(draft.schema, false)])}
            >
              Add test case
            </Button>
          )}
        </div>

        {!readOnly && (
          <ReferenceRunner
            draft={draft}
            engines={chosen.length ? chosen : ENGINE_ORDER}
            labels={labels}
            onUse={(caseId, result) => updateCase(caseId, { expected: result })}
          />
        )}
      </fieldset>
    </Modal>
  );
}

function SchemaEditor({ schema, error, readOnly, onTable, onAdd, onRemove }) {
  return (
    <div>
      <div className="mb-1 text-headline">Tables</div>
      <p className="mb-3 text-[13px] text-ink-2">
        Names use lowercase letters, digits and _. SkillHire creates these tables with the right types on every engine.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {schema.map((t) => (
          <div key={t._id} className="rounded-2xl border border-hairline p-3">
            <div className="mb-2 flex items-center gap-2">
              <Table2 className="size-4 shrink-0 text-ink-3" />
              <input
                aria-label="Table name"
                value={t.name}
                onChange={(e) => onTable(t._id, { name: e.target.value.toLowerCase() })}
                className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 font-mono text-[14px] font-semibold outline-none hover:bg-fill focus:bg-fill"
              />
              {!readOnly && (
                <IconButton label="Remove table" size="sm" disabled={schema.length <= 1} onClick={() => onRemove(t._id)}>
                  <Trash2 className="size-4" />
                </IconButton>
              )}
            </div>
            <div className="space-y-1.5">
              {t.columns.map((col) => (
                <div key={col._id} className="flex items-center gap-2">
                  <input
                    aria-label="Column name"
                    value={col.name}
                    onChange={(e) =>
                      onTable(t._id, {
                        columns: t.columns.map((x) => (x._id === col._id ? { ...x, name: e.target.value.toLowerCase() } : x)),
                      })
                    }
                    className="h-9 min-w-0 flex-1 rounded-lg border border-hairline bg-surface px-2.5 font-mono text-[13px] outline-none focus:border-accent"
                  />
                  <select
                    aria-label="Column type"
                    value={col.type}
                    onChange={(e) =>
                      onTable(t._id, {
                        columns: t.columns.map((x) => (x._id === col._id ? { ...x, type: e.target.value } : x)),
                      })
                    }
                    className="h-9 w-36 shrink-0 rounded-lg border border-hairline bg-surface px-2 text-[13px] outline-none focus:border-accent"
                  >
                    {TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  {!readOnly && (
                    <IconButton
                      label="Remove column"
                      size="sm"
                      disabled={t.columns.length <= 1}
                      onClick={() => onTable(t._id, { columns: t.columns.filter((x) => x._id !== col._id) })}
                    >
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  )}
                </div>
              ))}
            </div>
            {!readOnly && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-1.5"
                icon={<Plus className="size-3.5" />}
                onClick={() => onTable(t._id, { columns: [...t.columns, { _id: uid(), name: "", type: "text" }] })}
              >
                Column
              </Button>
            )}
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
      {!readOnly && (
        <Button variant="ghost" size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={onAdd}>
          Add table
        </Button>
      )}
    </div>
  );
}

/** An editable grid: a header of column names and rows of text cells. */
function Grid({ columns, rows, onRows, onColumns, label, readOnly }) {
  const editable = !readOnly;
  const setCell = (r, c, v) => onRows(rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)));
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] font-semibold text-ink-2">{label}</span>
        <span className={clsx("flex gap-1", !editable && "hidden")}>
          {onColumns && (
            <button
              type="button"
              onClick={() => {
                onColumns([...columns, ""]);
                onRows(rows.map((r) => [...r, ""]));
              }}
              className="rounded-md px-1.5 py-0.5 text-[12px] font-medium text-accent hover:bg-accent-soft"
            >
              + Column
            </button>
          )}
          <button
            type="button"
            onClick={() => onRows([...rows, columns.map(() => "")])}
            className="rounded-md px-1.5 py-0.5 text-[12px] font-medium text-accent hover:bg-accent-soft"
          >
            + Row
          </button>
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-hairline scrollbar-thin">
        <table className="w-full border-collapse font-mono text-[12.5px]">
          <thead className="bg-fill">
            <tr>
              {columns.map((c, i) => (
                <th key={i} className="border-b border-hairline p-0 text-left font-semibold">
                  {onColumns && editable ? (
                    <span className="flex items-center">
                      <input
                        aria-label={`Result column ${i + 1}`}
                        value={c}
                        placeholder="column"
                        onChange={(e) => onColumns(columns.map((x, j) => (j === i ? e.target.value : x)))}
                        className="w-full min-w-20 bg-transparent px-2.5 py-1.5 font-semibold outline-none focus:bg-surface"
                      />
                      {columns.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove column ${c || i + 1}`}
                          onClick={() => {
                            onColumns(columns.filter((_, j) => j !== i));
                            onRows(rows.map((r) => r.filter((_, j) => j !== i)));
                          }}
                          className="px-1.5 text-ink-3 hover:text-danger"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ) : (
                    <span className="block px-2.5 py-1.5 whitespace-nowrap">{c || "?"}</span>
                  )}
                </th>
              ))}
              {editable && <th className="w-8 border-b border-hairline" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="border-b border-hairline last:border-0">
                {row.map((v, c) => (
                  <td key={c} className="p-0">
                    <input
                      aria-label={`${label} row ${r + 1} ${columns[c] || `column ${c + 1}`}`}
                      value={v}
                      placeholder="null"
                      onChange={(e) => setCell(r, c, e.target.value)}
                      className="w-full min-w-20 bg-transparent px-2.5 py-1.5 outline-none placeholder:text-ink-3/60 placeholder:italic focus:bg-accent-soft/40"
                    />
                  </td>
                ))}
                {editable && (
                  <td className="text-center">
                    <button
                      type="button"
                      aria-label={`Remove row ${r + 1}`}
                      onClick={() => onRows(rows.filter((_, i) => i !== r))}
                      className="px-1.5 text-ink-3 hover:text-danger"
                    >
                      ×
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + (editable ? 1 : 0)} className="px-2.5 py-1.5 text-ink-3 italic">
                  No rows
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CaseEditor({ number, value, schema, canRemove, onChange, onRemove, readOnly }) {
  return (
    <div className="rounded-2xl border border-hairline p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="text-[14px] font-medium">Case {number}</span>
        <Badge tone={value.is_sample ? "accent" : "neutral"}>
          {value.is_sample ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
          {value.is_sample ? "Sample" : "Hidden"}
        </Badge>
        <div className="ml-auto flex items-center gap-3">
          <Checkbox checked={value.is_sample} onChange={(v) => onChange({ is_sample: v })} label="Show to candidates" />
          <label className="flex items-center gap-1.5 text-[13px] text-ink-2">
            Weight
            <input
              type="number"
              min={1}
              value={value.weight}
              onChange={(e) => onChange({ weight: Math.max(1, Number(e.target.value) || 1) })}
              className="h-8 w-14 rounded-lg border border-hairline bg-surface px-2 text-[13px] outline-none focus:border-accent"
            />
          </label>
          {!readOnly && (
            <IconButton label="Remove case" size="sm" disabled={!canRemove} onClick={onRemove}>
              <Trash2 className="size-4" />
            </IconButton>
          )}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          {schema.map((t) => (
            <Grid
              key={t._id}
              readOnly={readOnly}
              label={t.name || "table"}
              columns={t.columns.map((c) => c.name)}
              rows={(value.tables[t._id] ?? []).map((row) => t.columns.map((c) => row[c._id] ?? ""))}
              onRows={(rows) =>
                onChange({
                  tables: {
                    ...value.tables,
                    [t._id]: rows.map((r) => Object.fromEntries(t.columns.map((c, i) => [c._id, r[i] ?? ""]))),
                  },
                })
              }
            />
          ))}
        </div>
        <Grid
          label="expected result"
          readOnly={readOnly}
          columns={value.expected.columns}
          rows={value.expected.rows}
          onColumns={(columns) => onChange({ expected: { ...value.expected, columns } })}
          onRows={(rows) => onChange({ expected: { ...value.expected, rows } })}
        />
      </div>
    </div>
  );
}

/** Run a reference answer on the draft's cases, then copy its results in as the expected ones. */
function ReferenceRunner({ draft, engines, labels, onUse }) {
  const [engine, setEngine] = useState(engines.includes("sqlite") ? "sqlite" : engines[0]);
  const apiSchema = useMemo(() => toApi(draft).schema, [draft]);
  const [code, setCode] = useState("");
  const starter = starterFor({ kind: "database", schema: apiSchema }, engine);
  const value = code || starter;
  const run = useMutation({
    mutationFn: () => {
      const { schema, cases } = toApi(draft);
      return api.post("/hr/questions/run-database/", {
        schema,
        test_cases: cases,
        order_matters: draft.order_matters,
        time_limit_seconds: Number(draft.time_limit_seconds) || 5,
        language: engine,
        code: value,
      });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const results = run.data?.results ?? [];
  const useAll = () =>
    results.forEach((r, i) => {
      const table = parseResult(r.stdout);
      if (table) onUse(draft.test_cases[i]._id, { columns: table.columns, rows: table.rows.map((row) => row.map(cellText)) });
    });

  return (
    <div className="rounded-2xl bg-fill/50 p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-headline">Reference answer</div>
          <p className="text-[13px] text-ink-2">
            Runs on the cases above, saved or not. Use its results as the expected ones, or check they match.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <Select
            label="Run on"
            value={engine}
            onChange={(e) => {
              if (!code || code === starter) setCode("");
              setEngine(e);
            }}
            options={engines.map((e) => ({ value: e, label: labels[e] ?? e }))}
            className="w-44"
          />
          <Button icon={<Play className="size-4" />} loading={run.isPending} onClick={() => run.mutate()}>
            Run
          </Button>
        </div>
      </div>
      <CodeEditor language={engine} value={value} onChange={setCode} height={180} />
      {results.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={clsx("text-[14px] font-semibold", run.data.passed === run.data.total ? "text-success" : "text-ink")}
            >
              Matches the expected result in {run.data.passed} of {run.data.total} cases
            </span>
            {results.some((r) => parseResult(r.stdout)) && (
              <Button size="sm" variant="secondary" icon={<Wand2 className="size-3.5" />} onClick={useAll}>
                Use all as expected results
              </Button>
            )}
          </div>
          {results.map((r, i) => {
            const table = parseResult(r.stdout);
            return (
              <div key={i} className="rounded-xl border border-hairline bg-surface p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[13px] font-medium">
                  {r.passed ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-danger" />}
                  Case {i + 1} · {r.passed ? "matches" : r.status.replace("_", " ")}
                  <span className="font-normal text-ink-3">{r.time_ms} ms</span>
                  {table && !r.passed && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto"
                      onClick={() =>
                        onUse(draft.test_cases[i]._id, {
                          columns: table.columns,
                          rows: table.rows.map((row) => row.map(cellText)),
                        })
                      }
                    >
                      Use as expected
                    </Button>
                  )}
                </div>
                {r.stderr && !table && <p className="font-mono text-[12.5px] text-danger">{r.stderr}</p>}
                {r.stderr && table && <p className="mb-2 text-[13px] text-ink-2">{r.stderr}</p>}
                {table && <DataTable columns={table.columns} rows={table.rows} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
