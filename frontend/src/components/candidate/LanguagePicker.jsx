import clsx from "clsx";
import { Check, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const PER_COLUMN = 8;

/**
 * "Python 3 ⌄" that opens every allowed language in columns of eight, with a tick on the current one.
 * Arrow keys move through the grid, Enter picks, Escape or a click outside closes.
 */
export function LanguagePicker({ value, options, onChange, className }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const items = useRef([]);
  const current = options.find((o) => o.value === value) ?? options[0];
  const narrow = typeof window !== "undefined" && window.innerWidth < 520;
  const rows = narrow ? Math.ceil(options.length / 2) : Math.min(PER_COLUMN, options.length);
  const columns = [];
  for (let i = 0; i < options.length; i += rows) columns.push(options.slice(i, i + rows));

  useEffect(() => {
    if (!open) return;
    const close = (e) => !root.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    const index = Math.max(0, options.findIndex((o) => o.value === value));
    requestAnimationFrame(() => items.current[index]?.focus());
    return () => document.removeEventListener("mousedown", close);
  }, [open, options, value]);

  const onKeyDown = (e) => {
    const index = items.current.indexOf(document.activeElement);
    const move = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rows, ArrowLeft: -rows }[e.key];
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    } else if (move && index >= 0) {
      e.preventDefault();
      items.current[Math.min(options.length - 1, Math.max(0, index + move))]?.focus();
    }
  };

  if (options.length < 2) {
    return <span className={clsx("px-1 text-[13px] font-medium text-ink", className)}>{current?.label}</span>;
  }

  let n = 0;
  return (
    <div ref={root} className={clsx("relative", className)} onKeyDown={onKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Language: ${current?.label}`}
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "flex h-8 items-center gap-1 rounded-lg pr-2 pl-2.5 text-[13.5px] font-medium transition-colors focus-ring",
          open ? "bg-fill-2 text-ink" : "text-ink hover:bg-fill",
        )}
      >
        {current?.label}
        <ChevronDown className={clsx("size-4 text-ink-3 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label="Languages"
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="material absolute top-full left-0 z-50 mt-1.5 flex max-h-[min(440px,70vh)] max-w-[calc(100vw-2rem)] origin-top-left divide-x divide-hairline overflow-y-auto overscroll-contain rounded-2xl p-1.5"
          >
            {columns.map((column, c) => (
              <div key={c} className="flex w-40 min-w-0 shrink flex-col px-1 first:pl-0 last:pr-0">
                {column.map((o) => {
                  const i = n++;
                  const selected = o.value === value;
                  return (
                    <button
                      key={o.value}
                      ref={(el) => (items.current[i] = el)}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setOpen(false);
                        if (!selected) onChange(o.value);
                      }}
                      className={clsx(
                        "flex min-h-9 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[14px] transition-colors hover:bg-fill focus-visible:bg-fill focus-visible:outline-none",
                        selected ? "font-medium text-ink" : "text-ink-2 hover:text-ink",
                      )}
                    >
                      <span className="grid w-4 shrink-0 place-items-center">
                        {selected && <Check className="size-4 text-accent" strokeWidth={2.5} />}
                      </span>
                      <span className="truncate">{o.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
