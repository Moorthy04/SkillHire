import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { useTheme } from "@/lib/theme";
import { nameOf, nextTint, paperOf, setTint, TINTS, useTint } from "@/lib/tint";

/** A single drop of ink, filled with the colour of the canvas it stands for. */
function Drop({ color, className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 2.6c-.3 0-.5.1-.7.4C9.6 5.2 5.6 10.4 5.6 14.4a6.4 6.4 0 0 0 12.8 0c0-4-4-9.2-5.7-11.4-.2-.3-.4-.4-.7-.4Z"
        fill={color}
      />
      <path d="M9.2 14.6a3 3 0 0 0 2.2 2.6" fill="none" stroke="white" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function centre(event) {
  const r = event.currentTarget.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * The drop in the bottom-left corner. Each press moves the canvas on to its next tint, spreading out from the
 * drop, in light mode and dark alike. Desktop only; the same choice is in the appearance menu, so phones
 * aren't left out.
 */
export function TintButton({ className }) {
  const dark = useTheme().theme === "dark";
  const tint = useTint();
  const [ripple, setRipple] = useState(0);
  const name = nameOf(tint, dark);
  return (
    <div className={clsx("group fixed bottom-6 left-6 z-40 hidden items-center gap-2 lg:flex", className)}>
      <button
        type="button"
        aria-label={`Canvas colour: ${name}. Change it`}
        onClick={(e) => {
          setRipple((n) => n + 1);
          nextTint(centre(e));
        }}
        className="relative grid size-9 place-items-center rounded-full transition-[background-color,backdrop-filter,transform] duration-200 hover:bg-fill hover:backdrop-blur-md focus-ring active:scale-90"
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={tint.id}
            className="grid"
            initial={{ y: -7, scale: 0.5, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 6, scale: 0.6, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.45, duration: 0.5 }}
          >
            <Drop color={tint.ink} className="size-[15px]" />
          </motion.span>
        </AnimatePresence>
        <AnimatePresence>
          {ripple > 0 && (
            <motion.span
              key={ripple}
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full border-2"
              style={{ borderColor: tint.ink }}
              initial={{ scale: 0.5, opacity: 0.55 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
            />
          )}
        </AnimatePresence>
      </button>
      <span className="pointer-events-none translate-x-[-4px] rounded-full bg-[var(--sheet-bg)] px-2.5 py-1 text-[12px] font-medium text-ink-2 opacity-0 shadow-[0_0_0_0.5px_var(--glass-rim),0_4px_12px_rgb(0_0_0/0.06)] backdrop-blur-xl transition-[opacity,translate] duration-200 group-hover:translate-x-0 group-hover:opacity-100">
        {name}
      </span>
    </div>
  );
}

/**
 * The six canvases as swatches, for the appearance menu, each showing the paper of the current appearance.
 * Picking one leaves the menu open to try another.
 */
export function TintSwatches() {
  const dark = useTheme().theme === "dark";
  const tint = useTint();
  return (
    <div className="px-3 pt-1.5 pb-2">
      <p className="text-[12px] font-medium text-ink-3">Canvas</p>
      <div role="radiogroup" aria-label="Canvas colour" className="mt-2 flex gap-2">
        {TINTS.map((t) => {
          const on = t.id === tint.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={nameOf(t, dark)}
              title={nameOf(t, dark)}
              onClick={(e) => setTint(t.id, centre(e))}
              className={clsx(
                "grid size-6 place-items-center rounded-full border transition-transform duration-150 hover:scale-110 focus-ring",
                on && "ring-2 ring-accent ring-offset-2 ring-offset-[var(--sheet-bg)]",
              )}
              style={{ background: paperOf(t, dark), borderColor: `${t.ink}66` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: t.ink }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
