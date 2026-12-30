import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * An Apple Store shelf: a heading, then cards that scroll sideways and snap. The row bleeds to the page's
 * padding edge so a peeking card hints there's more; paddles appear once the row overflows.
 */
export function Shelf({ heading, action, children, className, label }) {
  const row = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const page = (direction) => {
    const el = row.current;
    el.scrollBy({ left: direction * Math.max(280, el.clientWidth * 0.8), behavior: "smooth" });
  };
  const overflows = !(edge.start && edge.end);

  return (
    <section className={className} aria-label={label}>
      <div className="flex items-end justify-between gap-x-6 gap-y-3 max-sm:flex-wrap">
        <h2 className="text-section min-w-0 text-balance">{heading}</h2>
        <div className="flex shrink-0 items-center gap-4 pb-1.5">
          {action}
          {overflows && (
            <div className="flex gap-2 max-sm:hidden">
              <Paddle label="Previous" disabled={edge.start} onClick={() => page(-1)}>
                <ChevronLeft className="size-[18px]" />
              </Paddle>
              <Paddle label="Next" disabled={edge.end} onClick={() => page(1)}>
                <ChevronRight className="size-[18px]" />
              </Paddle>
            </div>
          )}
        </div>
      </div>
      <div
        ref={row}
        onScroll={measure}
        className="-mx-4 mt-6 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overscroll-x-contain px-4 pt-1 pb-8 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:gap-5 sm:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </section>
  );
}

function Paddle({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "focus-ring grid size-9 place-items-center rounded-full bg-fill-2/70 text-ink transition-[background-color,opacity] duration-200",
        disabled ? "opacity-35" : "hover:bg-fill-2",
      )}
    >
      {children}
    </button>
  );
}
