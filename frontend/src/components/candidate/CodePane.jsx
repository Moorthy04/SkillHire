import Editor from "@monaco-editor/react";
import clsx from "clsx";
import { CheckCircle2, Loader2, Play, Terminal, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Button, Segmented, Textarea } from "@/components/ui";

const MONACO_LANG = { python: "python", javascript: "javascript", cpp: "cpp", c: "c", java: "java" };

export const RUN_STATUS = {
  accepted: "Passed",
  wrong_answer: "Wrong answer",
  runtime_error: "Runtime error",
  compile_error: "Compilation error",
  time_limit: "Time limit exceeded",
  error: "Runner error",
};

function useDarkMode() {
  const [dark, setDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = (e) => setDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return dark;
}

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

export function StatementPane({ question, index, total }) {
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
  const dark = useDarkMode();
  const [mode, setMode] = useState("samples");
  const [input, setInput] = useState("");
  const passed = results?.filter((r) => r.passed).length ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-hairline px-4">
        {question.languages.length > 1 ? (
          <Segmented
            size="sm"
            value={language}
            onChange={onLanguage}
            options={question.languages.map((l) => ({ value: l, label: labels[l] ?? l }))}
          />
        ) : (
          <span className="text-[13px] font-medium text-ink-2">{labels[language] ?? language}</span>
        )}
        <span className="text-[12px] text-ink-3">{saving ? "Saving…" : "Saved automatically"}</span>
      </div>
      <div className="min-h-0 flex-1">
        <Editor
          key={`${question.id}-${language}`}
          language={MONACO_LANG[language] ?? "plaintext"}
          value={code}
          theme={dark ? "vs-dark" : "light"}
          onChange={(v) => onCode(v ?? "")}
          loading={<Loader2 className="size-5 animate-spin text-ink-3" />}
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
      <div className="flex h-64 shrink-0 flex-col border-t border-hairline bg-surface-2">
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 px-4">
          <Segmented
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: "samples", label: "Sample tests" },
              { value: "custom", label: "Custom input" },
            ]}
          />
          <Button
            size="sm"
            variant="secondary"
            loading={running}
            icon={<Play className="size-3.5" />}
            onClick={() => onRun(mode === "custom" ? input : undefined)}
          >
            Run
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin">
          {mode === "custom" ? (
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
                  {!r.passed && (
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
