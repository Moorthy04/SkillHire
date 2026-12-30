import Editor from "@monaco-editor/react";
import { useEffect, useState } from "react";

import { Spinner } from "@/components/ui";

const MONACO_LANGUAGE = {
  python: "python",
  javascript: "javascript",
  cpp: "cpp",
  c: "c",
  java: "java",
};

function useDark() {
  const query = "(prefers-color-scheme: dark)";
  const [dark, setDark] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = (e) => setDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return dark;
}

export function CodeEditor({ language, value, onChange, height = 260, readOnly }) {
  const dark = useDark();
  return (
    <div className="overflow-hidden rounded-field border border-field/50 bg-surface">
      <Editor
        height={height}
        language={MONACO_LANGUAGE[language] ?? "plaintext"}
        value={value}
        theme={dark ? "vs-dark" : "light"}
        onChange={(v) => onChange?.(v ?? "")}
        loading={<Spinner />}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "SF Mono, ui-monospace, Menlo, Consolas, monospace",
          scrollBeyondLastLine: false,
          padding: { top: 12, bottom: 12 },
          tabSize: 4,
          automaticLayout: true,
          renderLineHighlight: "none",
          overviewRulerLanes: 0,
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
        }}
      />
    </div>
  );
}
