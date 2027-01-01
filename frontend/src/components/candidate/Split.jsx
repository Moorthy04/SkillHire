import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** A pane size in percent that survives reloads, one per `key`. */
export function useSplit(key, initial, min, max) {
  const [value, setValue] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem(key));
      return Number.isFinite(saved) ? clamp(saved, min, max) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, String(Math.round(value * 10) / 10));
    } catch {
      /* private mode: the size just isn't remembered */
    }
  }, [key, value]);
  return [value, (v) => setValue(clamp(v, min, max))];
}

/**
 * The bar between two panes. Drag it, or focus it and use the arrow keys; double-click puts it back.
 * `vertical` splits left from right and reports the left pane's width; otherwise it splits top from bottom and
 * reports the bottom pane's height. Both as a percent of `container`.
 */
export function SplitHandle({ vertical, value, onChange, reset, min, max, container, label, className }) {
  const [dragging, setDragging] = useState(false);
  const frame = useRef(0);

  const move = (e) => {
    const box = container.current?.getBoundingClientRect();
    if (!box) return;
    const pct = vertical ? ((e.clientX - box.left) / box.width) * 100 : ((box.bottom - e.clientY) / box.height) * 100;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => onChange(pct));
  };

  useEffect(() => {
    if (!dragging) return;
    const { style } = document.body;
    const before = [style.cursor, style.userSelect];
    style.cursor = vertical ? "col-resize" : "row-resize";
    style.userSelect = "none";
    return () => {
      [style.cursor, style.userSelect] = before;
    };
  }, [dragging, vertical]);

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 10 : 2;
    const delta = vertical
      ? { ArrowLeft: -step, ArrowRight: step }[e.key]
      : { ArrowUp: step, ArrowDown: -step }[e.key];
    if (delta) {
      e.preventDefault();
      onChange(value + delta);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      onChange(e.key === "Home" ? min : max);
    } else if (e.key === "Enter") {
      e.preventDefault();
      onChange(reset);
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      title={`${label}. Drag, or use the arrow keys. Double-click to reset.`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      }}
      onPointerMove={(e) => dragging && move(e)}
      onPointerUp={(e) => {
        e.currentTarget.releasePointerCapture(e.pointerId);
        setDragging(false);
      }}
      onDoubleClick={() => onChange(reset)}
      onKeyDown={onKeyDown}
      className={clsx(
        "group relative z-10 flex shrink-0 touch-none items-center justify-center outline-none",
        vertical ? "w-2 cursor-col-resize" : "h-2 cursor-row-resize",
        className,
      )}
    >
      {/* The hairline, which turns accent while hovered, focused or dragged. */}
      <span
        className={clsx(
          "absolute bg-hairline transition-colors group-hover:bg-accent/60 group-focus-visible:bg-accent",
          vertical ? "inset-y-0 left-1/2 w-px -translate-x-1/2" : "inset-x-0 top-1/2 h-px -translate-y-1/2",
          dragging && "!bg-accent",
        )}
      />
      {/* The grip. */}
      <span
        className={clsx(
          "relative rounded-full bg-ink-3/40 transition-colors group-hover:bg-accent group-focus-visible:bg-accent",
          vertical ? "h-8 w-1" : "h-1 w-8",
          dragging && "!bg-accent",
        )}
      />
    </div>
  );
}
