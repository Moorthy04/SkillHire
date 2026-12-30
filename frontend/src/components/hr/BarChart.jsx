import { format } from "date-fns";
import { motion } from "motion/react";
import { useState } from "react";

/** A small, accessible daily bar chart drawn in SVG. */
export function BarChart({ data, height = 160 }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const gap = 6;
  const width = 560;
  const bar = (width - gap * (data.length - 1)) / Math.max(1, data.length);
  const chartHeight = height - 22;

  return (
    <figure className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`Applicants per day over the last ${data.length} days, ${total} in total`}
      >
        {[0.25, 0.5, 0.75, 1].map((t) => (
          <line
            key={t}
            x1={0}
            x2={width}
            y1={chartHeight * (1 - t)}
            y2={chartHeight * (1 - t)}
            stroke="var(--hairline)"
            strokeDasharray="2 4"
          />
        ))}
        {data.map((d, i) => {
          const h = Math.max(d.count ? 4 : 2, (d.count / max) * (chartHeight - 8));
          const x = i * (bar + gap);
          const active = hover === i;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={x} y={0} width={bar} height={chartHeight} fill="transparent" />
              <motion.rect
                x={x}
                width={bar}
                rx={Math.min(6, bar / 2)}
                initial={{ height: 0, y: chartHeight }}
                animate={{ height: h, y: chartHeight - h }}
                transition={{ type: "spring", stiffness: 140, damping: 22, delay: i * 0.025 }}
                fill={d.count ? "var(--accent)" : "var(--fill-2)"}
                opacity={hover === null || active ? 1 : 0.45}
              >
                <title>{`${format(new Date(d.date), "EEE d MMM")}: ${d.count}`}</title>
              </motion.rect>
              {(i % 2 === 0 || i === data.length - 1) && (
                <text x={x + bar / 2} y={height - 4} textAnchor="middle" fontSize={11} fill="var(--ink-3)">
                  {format(new Date(d.date), "d")}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && data[hover] && (
        <div
          className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-canvas shadow-float"
          style={{ left: `${((hover * (bar + gap) + bar / 2) / width) * 100}%` }}
        >
          {data[hover].count} · {format(new Date(data[hover].date), "EEE d MMM")}
        </div>
      )}
    </figure>
  );
}
