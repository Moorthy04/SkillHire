import clsx from "clsx";

/** Quiet, Apple-style table: hairline rows, no zebra, generous padding. */
export function Table({ head, children, className }) {
  return (
    <div className={clsx("overflow-x-auto scrollbar-thin", className)}>
      <table className="w-full min-w-[720px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-hairline text-[12px] font-medium text-ink-2">
            {head.map((h, i) => (
              <th key={i} className="px-6 py-3 font-medium whitespace-nowrap first:pl-6 last:pr-6 last:text-right">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-hairline [&>tr:last-child]:border-0">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className, ...rest }) {
  return (
    <td className={clsx("px-6 py-4 align-middle whitespace-nowrap first:whitespace-normal last:text-right", className)} {...rest}>
      {children}
    </td>
  );
}

/* Widths cycle by row, so placeholder rows read like different entries rather than one row repeated. */
const pick = (widths, row) => (Array.isArray(widths) ? widths[row % widths.length] : widths);

function SkeletonCell({ col, row, last }) {
  if (!col) return null;
  const align = last && "ml-auto";
  if (col.kind === "person") {
    return (
      <div className="flex items-center gap-3">
        {col.avatar && (
          <span
            aria-hidden
            className={clsx("skeleton shrink-0", col.square ? "!rounded-[26%]" : "!rounded-full")}
            style={{ width: col.avatar, height: col.avatar }}
          />
        )}
        <div className="min-w-0 space-y-2 py-0.5">
          <div aria-hidden className={clsx("skeleton h-3.5 !rounded-full", pick(col.w, row))} />
          <div aria-hidden className={clsx("skeleton h-3 !rounded-full", pick(col.w2, row))} />
        </div>
      </div>
    );
  }
  const shape = {
    text: "h-3 !rounded-full",
    strong: "h-3.5 !rounded-full",
    pill: "h-6 !rounded-full",
    button: "h-8 !rounded-full",
  }[col.kind];
  return <div aria-hidden className={clsx("skeleton", shape, pick(col.w, row), align)} />;
}

/**
 * A table still loading: the real headings over rows of placeholders, one per column in that column's shape.
 * `cols` describes each column: { kind: "person" | "text" | "strong" | "pill" | "button", w, w2, avatar } or null
 * for a column that stays empty. `w` and `w2` are width classes, or lists of them to vary by row.
 */
export function TableSkeleton({ head, cols, rows = 5 }) {
  return (
    <div role="status" aria-label="Loading">
      <Table head={head}>
        {Array.from({ length: rows }, (_, r) => (
          <tr key={r}>
            {cols.map((col, c) => (
              <Td key={c}>
                <SkeletonCell col={col} row={r} last={c === cols.length - 1} />
              </Td>
            ))}
          </tr>
        ))}
      </Table>
    </div>
  );
}
