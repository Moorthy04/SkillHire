import Editor from "@monaco-editor/react";
import clsx from "clsx";
import { CheckCircle2, Maximize2, Minimize2, Play, RotateCcw, Terminal, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DataTable, InputTables, parseResult, SchemaView } from "@/components/candidate/DataTable";
import { LanguagePicker } from "@/components/candidate/LanguagePicker";
import { SplitHandle, useSplit } from "@/components/candidate/Split";
import { Button, EditorSkeleton, Segmented, Textarea, useConfirm } from "@/components/ui";
import { inCatalogOrder, monacoLanguage, starterFor } from "@/lib/languages";
import { useTheme } from "@/lib/theme";

function IconButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-fill hover:text-ink focus-ring [&>svg]:size-4"
    >
      {children}
    </button>
  );
}

export const RUN_STATUS = {
  accepted: "Passed",
  wrong_answer: "Wrong answer",
  runtime_error: "Runtime error",
  compile_error: "Compilation error",
  time_limit: "Time limit exceeded",
  error: "Runner error",
};

function Block({ label, children, tone }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-3">{label}</div>
      <pre
        className={clsx(
          "max-h-40 overflow-auto rounded-lg bg-fill px-3 py-2 font-mono text-[12.5px] leading-5 whitespace-pre-wrap scrollbar-thin",
          tone === "danger" && "text-danger",
        )}
      >
        {children || " "}
      </pre>
    </div>
  );
}

function DatabaseStatement({ question }) {
  const pandas = question.languages.includes("pandas");
  const sql = question.languages.some((l) => l !== "pandas");
  return (
    <>
      <div className="mt-6 text-headline">Tables</div>
      <div className="mt-2">
        <SchemaView schema={question.schema} />
      </div>
      {question.sample_cases.map((c, i) => {
        const expected = parseResult(c.expected_output);
        return (
          <div key={i} className="mt-6 space-y-3">
            <div className="text-headline">Example {i + 1}</div>
            <InputTables schema={question.schema} raw={c.input} />
            {expected && <DataTable caption="Expected result" columns={expected.columns} rows={expected.rows} />}
          </div>
        );
      })}
      <p className="mt-6 text-[13px] text-ink-2">
        {[
          sql && "Write one SQL query that returns the result table.",
          pandas && "In pandas, return the result from solve() as a DataFrame.",
          question.order_matters
            ? "Rows must come in the order shown."
            : "Rows can come in any order.",
          `Time limit ${question.time_limit_seconds}s per test.`,
        ]
          .filter(Boolean)
          .join(" ")}
        {question.hidden_case_count > 0 &&
          ` Your answer is also checked on ${question.hidden_case_count} hidden test${question.hidden_case_count === 1 ? "" : "s"}.`}
      </p>
    </>
  );
}

export function StatementPane({ question, index, total }) {
  if (question.kind === "database") {
    return (
      <div className="h-full overflow-y-auto px-6 py-6 scrollbar-thin lg:px-8">
        <div className="text-[13px] text-ink-2">
          Problem {index + 1} of {total} · {Number(question.marks)} marks
        </div>
        <h2 className="text-title-2 mt-1">{question.title || "Database problem"}</h2>
        <div className="mt-5 whitespace-pre-wrap text-[15px] leading-[1.65]">{question.body}</div>
        <DatabaseStatement question={question} />
      </div>
    );
  }
  return (
    <div className="h-full overflow-y-auto px-6 py-6 scrollbar-thin lg:px-8">
      <div className="text-[13px] text-ink-2">
        Problem {index + 1} of {total} · {Number(question.marks)} marks
      </div>
      <h2 className="text-title-2 mt-1">{question.title || "Coding problem"}</h2>
      <div className="mt-5 whitespace-pre-wrap text-[15px] leading-[1.65]">{question.body}</div>
      {question.sample_cases.map((c, i) => (
        <div key={i} className="mt-6 space-y-3">
          <div className="text-headline">Example {i + 1}</div>
          <Block label="Input">{c.input}</Block>
          <Block label="Expected output">{c.expected_output}</Block>
        </div>
      ))}
      <p className="mt-6 text-[13px] text-ink-2">
        Read from standard input and print to standard output. Time limit {question.time_limit_seconds}s per test.
        {question.hidden_case_count > 0 &&
          ` Your solution is also graded on ${question.hidden_case_count} hidden test${question.hidden_case_count === 1 ? "" : "s"}.`}
      </p>
    </div>
  );
}

export function EditorPane({
  question,
  language,
  code,
  labels,
  onLanguage,
  onCode,
  onRun,
  running,
  results,
  custom,
  saving,
}) {
  const dark = useTheme().theme === "dark";
  const confirm = useConfirm();
  const database = question.kind === "database";
  const [mode, setMode] = useState("samples");
  const [input, setInput] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const pane = useRef(null);
  const [resultsHeight, setResultsHeight] = useSplit("skillhire.split.results", 34, 14, 75);
  const passed = results?.filter((r) => r.passed).length ?? 0;
  const options = inCatalogOrder(question.languages, labels).map((l) => ({ value: l, label: labels[l] ?? l }));
  const starter = starterFor(question, language);

  useEffect(() => {
    if (!expanded) return;
    const esc = (e) => e.key === "Escape" && setExpanded(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [expanded]);

  const reset = async () => {
    if (code.trim() === starter.trim()) return;
    const ok = await confirm({
      title: "Reset to the starter code?",
      body: `Your ${labels[language] ?? language} code for this problem will be replaced. This can't be undone.`,
      confirm: "Reset code",
      danger: true,
    });
    if (ok) onCode(starter);
  };

  return (
    <div ref={pane} className={clsx("flex min-h-0 flex-col bg-surface", expanded ? "fixed inset-0 z-40" : "h-full")}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-hairline pr-2 pl-2.5">
        <LanguagePicker value={language} options={options} onChange={onLanguage} />
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton label="Reset to starter code" onClick={reset}>
            <RotateCcw />
          </IconButton>
          <IconButton label={expanded ? "Exit full editor (Esc)" : "Expand editor"} onClick={() => setExpanded((x) => !x)}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </IconButton>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <Editor
          key={`${question.id}-${language}`}
          language={monacoLanguage(language)}
          value={code}
          theme={dark ? "vs-dark" : "light"}
          onChange={(v) => onCode(v ?? "")}
          onMount={(editor) => {
            editor.onDidChangeCursorPosition((e) => setCursor({ line: e.position.lineNumber, column: e.position.column }));
          }}
          loading={<EditorSkeleton className="size-full" lines={14} />}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            fontFamily: "SF Mono, ui-monospace, Menlo, Consolas, monospace",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            contextmenu: false,
            dragAndDrop: false,
            tabSize: 4,
            padding: { top: 14 },
            renderLineHighlight: "line",
            smoothScrolling: true,
          }}
        />
      </div>
      <div className="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-hairline px-3.5 text-[12px] text-ink-3">
        <span className={clsx(saving && "text-shimmer")}>{saving ? "Saving" : "Saved"}</span>
        <span className="tabular-nums">
          Ln {cursor.line}, Col {cursor.column}
        </span>
      </div>
      <SplitHandle
        label="Resize the editor and the test results"
        value={resultsHeight}
        onChange={setResultsHeight}
        reset={34}
        min={14}
        max={75}
        container={pane}
        className="-my-1"
      />
      <div style={{ height: `${resultsHeight}%` }} className="flex min-h-24 shrink-0 flex-col bg-surface-2">
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 px-4">
          {database ? (
            <span className="text-[13px] font-medium text-ink-2">Sample tests</span>
          ) : (
            <Segmented
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: "samples", label: "Sample tests" },
                { value: "custom", label: "Custom input" },
              ]}
            />
          )}
          <Button
            size="sm"
            variant="secondary"
            loading={running}
            icon={<Play className="size-3.5" />}
            onClick={() => onRun(mode === "custom" && !database ? input : undefined)}
          >
            Run
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin">
          {mode === "custom" && !database ? (
            <div className="grid gap-3 md:grid-cols-2">
              <Textarea
                label="Input"
                minRows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="font-mono !text-[13px]"
              />
              {custom ? (
                <div className="space-y-2">
                  <div
                    className={clsx(
                      "text-[13px] font-medium",
                      custom.status === "accepted" ? "text-success" : "text-danger",
                    )}
                  >
                    {custom.status === "accepted" ? "Ran successfully" : RUN_STATUS[custom.status]} · {custom.time_ms}{" "}
                    ms
                  </div>
                  <Block label="Output">{custom.stdout}</Block>
                  {custom.stderr && (
                    <Block label="Errors" tone="danger">
                      {custom.stderr}
                    </Block>
                  )}
                </div>
              ) : (
                <p className="pt-2 text-[13px] text-ink-2">Type an input and press Run to see what your code prints.</p>
              )}
            </div>
          ) : results ? (
            <div className="space-y-3">
              <div
                className={clsx(
                  "flex items-center gap-2 text-[14px] font-semibold",
                  passed === results.length ? "text-success" : "text-ink",
                )}
              >
                {passed === results.length ? <CheckCircle2 className="size-4" /> : <Terminal className="size-4" />}
                {passed} of {results.length} sample tests passed
              </div>
              {results.map((r, i) => (
                <div key={r.case_id} className="rounded-xl border border-hairline p-3">
                  <div className="flex items-center gap-2 text-[13px] font-medium">
                    {r.passed ? (
                      <CheckCircle2 className="size-4 text-success" />
                    ) : (
                      <XCircle className="size-4 text-danger" />
                    )}
                    Example {i + 1} · {RUN_STATUS[r.status] ?? r.status}
                    <span className="ml-auto font-normal text-ink-3">{r.time_ms} ms</span>
                  </div>
                  {!r.passed && database && <DatabaseResult result={r} />}
                  {!r.passed && !database && (
                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                      <Block label="Input">{r.input ?? ""}</Block>
                      <Block label="Expected">{r.expected_output ?? ""}</Block>
                      <Block label={r.stderr ? "Error" : "Your output"} tone={r.stderr ? "danger" : undefined}>
                        {r.stderr || r.stdout}
                      </Block>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="pt-2 text-[13px] text-ink-2">
              Run your code against the examples. Hidden tests are checked when you submit.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** A failed database test: why, then the expected table beside the candidate's. */
function DatabaseResult({ result }) {
  const expected = parseResult(result.expected_output);
  const actual = parseResult(result.stdout);
  return (
    <div className="mt-3 space-y-3">
      {result.stderr && (
        <p className={clsx("text-[13px]", result.status === "wrong_answer" ? "text-ink" : "font-mono text-danger")}>
          {result.stderr}
        </p>
      )}
      {(expected || actual) && (
        <div className="grid gap-3 md:grid-cols-2">
          {expected && <DataTable caption="Expected" columns={expected.columns} rows={expected.rows} tone="success" />}
          {actual && <DataTable caption="Your result" columns={actual.columns} rows={actual.rows} tone="danger" />}
        </div>
      )}
    </div>
  );
}
