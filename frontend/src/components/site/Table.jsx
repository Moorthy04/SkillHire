import clsx from "clsx";

/** Quiet, Apple-style table: hairline rows, no zebra, generous padding. */
export function Table({ head, children, className }) {
  return (
    <div className={clsx("overflow-x-auto scrollbar-thin", className)}>
      <table className="w-full min-w-[720px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-hairline text-[12px] font-medium uppercase tracking-[0.04em] text-ink-3">
            {head.map((h, i) => (
              <th key={i} className="px-6 py-3 font-medium first:pl-6 last:pr-6 last:text-right">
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

export function Td({ children, className }) {
  return <td className={clsx("px-6 py-4 align-middle last:text-right", className)}>{children}</td>;
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="divide-y divide-hairline">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-6 px-6 py-4">
          <div className="skeleton size-9 rounded-full" />
          {Array.from({ length: cols - 1 }).map((__, c) => (
            <div key={c} className="skeleton h-3 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
