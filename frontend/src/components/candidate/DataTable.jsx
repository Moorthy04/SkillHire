import clsx from "clsx";

/** Human names for the portable column types (data_runner.COLUMN_TYPES). */
export const COLUMN_TYPES = {
  integer: "Whole number",
  decimal: "Decimal",
  text: "Text",
  date: "Date",
  timestamp: "Date and time",
  boolean: "True / false",
};

/** SQL spelling shown to candidates next to each column. */
const SQL_TYPE = {
  integer: "int",
  decimal: "decimal",
  text: "varchar",
  date: "date",
  timestamp: "timestamp",
  boolean: "boolean",
};

/** A test case's table data: {"tables": {name: rows}} → {name: rows}. Broken JSON reads as no data. */
export function parseTables(raw) {
  try {
    const data = JSON.parse(raw || "{}");
    return (data && typeof data === "object" && (data.tables ?? data)) || {};
  } catch {
    return {};
  }
}

/** A result table: {"columns": [...], "rows": [[...]]}, or null when it isn't one. */
export function parseResult(raw) {
  try {
    const data = JSON.parse(raw || "");
    return Array.isArray(data?.columns) && Array.isArray(data?.rows) ? data : null;
  } catch {
    return null;
  }
}

function Cell({ value }) {
  if (value === null || value === undefined) return <span className="text-ink-3 italic">null</span>;
  return String(value);
}

/** A read-only result or data table, LeetCode style: header row, hairlines, monospace cells. */
export function DataTable({ columns, rows, caption, className, tone }) {
  return (
    <div className={clsx("min-w-0", className)}>
      {caption && (
        <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-3">{caption}</div>
      )}
      <div
        className={clsx(
          "max-h-64 overflow-auto rounded-lg border scrollbar-thin",
          tone === "danger" ? "border-danger/40" : tone === "success" ? "border-success/40" : "border-hairline",
        )}
      >
        <table className="w-full border-collapse font-mono text-[12.5px] leading-5">
          <thead className="sticky top-0 bg-fill">
            <tr>
              {columns.map((c, i) => (
                <th key={i} className="border-b border-hairline px-3 py-1.5 text-left font-semibold whitespace-nowrap">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length || 1} className="px-3 py-2 text-ink-3 italic">
                  No rows
                </td>
              </tr>
            ) : (
              rows.map((row, r) => (
                <tr key={r} className="border-b border-hairline last:border-0">
                  {row.map((v, c) => (
                    <td key={c} className="px-3 py-1.5 whitespace-nowrap">
                      <Cell value={v} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Every table of a problem: its columns with their SQL types, as the statement shows them. */
export function SchemaView({ schema }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {schema.map((t) => (
        <div key={t.name} className="min-w-0 rounded-lg border border-hairline">
          <div className="border-b border-hairline bg-fill px-3 py-1.5 font-mono text-[13px] font-semibold">
            {t.name}
          </div>
          <table className="w-full font-mono text-[12.5px] leading-5">
            <tbody>
              {t.columns.map((c) => (
                <tr key={c.name}>
                  <td className="px-3 py-1">{c.name}</td>
                  <td className="px-3 py-1 text-right text-ink-3">{SQL_TYPE[c.type] ?? c.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

/** A test case's input tables, one under the other. */
export function InputTables({ schema, raw }) {
  const tables = parseTables(raw);
  return (
    <div className="space-y-3">
      {schema.map((t) => (
        <DataTable
          key={t.name}
          caption={`${t.name} table`}
          columns={t.columns.map((c) => c.name)}
          rows={tables[t.name] ?? []}
        />
      ))}
    </div>
  );
}
