import Editor from "@monaco-editor/react";
import { EditorSkeleton } from "@/components/ui";
import { useTheme } from "@/lib/theme";

const MONACO_LANGUAGE = {
  python: "python",
  javascript: "javascript",
  cpp: "cpp",
  c: "c",
  java: "java",
};

export function CodeEditor({ language, value, onChange, height = 260, readOnly }) {
  const dark = useTheme().theme === "dark";
  return (
    <div className="overflow-hidden rounded-field border border-field/50 bg-surface">
      <Editor
        height={height}
        language={MONACO_LANGUAGE[language] ?? "plaintext"}
        value={value}
        theme={dark ? "vs-dark" : "light"}
        onChange={(v) => onChange?.(v ?? "")}
        loading={<EditorSkeleton className="size-full" lines={Math.max(4, Math.floor((height - 24) / 21))} />}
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
