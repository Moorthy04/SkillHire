import clsx from "clsx";
import { motion } from "motion/react";

/*
 * Ink: the hand-made touches on top of the type. A highlighter across a phrase, a felt-tip line under a word, a
 * note scribbled in the margin with an arrow, and a wavy rule between sections. Each one draws itself the first
 * time it scrolls into view, then stays put. Use them sparingly: one or two per screen, on the words that matter.
 */

const VIEW = { once: true, margin: "0px 0px -12% 0px" };
const DRAW = { duration: 0.75, ease: [0.65, 0, 0.35, 1] };

/** A highlighter stroke behind a phrase, swept left to right. The words take full ink, even in a grey line. */
export function Marker({ children, className, delay = 0.15 }) {
  return (
    <motion.mark
      className={clsx("marker", className)}
      initial={{ backgroundSize: "0% 78%" }}
      whileInView={{ backgroundSize: "100% 78%" }}
      viewport={VIEW}
      transition={{ ...DRAW, delay }}
    >
      {children}
    </motion.mark>
  );
}

/*
 * One quick felt-tip gesture: out to the right, a hard turn back under itself, and a shorter return. Drawn in a
 * 200×14 box that stretches to the word; the stroke keeps its own width however wide the word is.
 */
const UNDERLINE = "M2 9.6C46 6.9 118 5.1 197 4.4C150 6.9 82 9.6 16 12.1C66 10.9 118 10.3 172 9.9";

/** A hand-drawn underline in highlighter yellow. Keep it to a word or a short phrase: it doesn't wrap. */
export function Scribble({ children, className, delay = 0.2 }) {
  return (
    <span className={clsx("relative inline-block whitespace-nowrap", className)}>
      <span className="relative z-[1]">{children}</span>
      <motion.svg
        aria-hidden
        viewBox="0 0 200 14"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-[-0.06em] -bottom-[0.2em] h-[0.42em] w-[calc(100%+0.12em)] overflow-visible"
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        whileInView={{ clipPath: "inset(0 0% 0 0)" }}
        viewport={VIEW}
        transition={{ ...DRAW, delay }}
      >
        <path
          d={UNDERLINE}
          fill="none"
          stroke="var(--scribble)"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ strokeWidth: "max(2.5px, 0.085em)" }}
        />
      </motion.svg>
    </span>
  );
}

/* Arrows drawn in a 72×72 box, each a loose curve and a two-stroke head, all pointing from the note outwards. */
const ARROWS = {
  "down-right": { line: "M8 8C30 10 52 22 60 56", head: "M48 50L60 57L64 43" },
  "down-left": { line: "M64 8C42 10 20 22 12 56", head: "M24 50L12 57L8 43" },
  down: { line: "M30 6C44 20 44 40 36 62", head: "M26 53L36 63L44 51" },
  right: { line: "M6 40C24 24 46 22 64 32", head: "M53 23L64 32L51 38" },
  left: { line: "M66 40C48 24 26 22 8 32", head: "M19 23L8 32L21 38" },
  "up-right": { line: "M8 64C30 62 52 50 60 16", head: "M48 23L60 15L65 29" },
  "up-left": { line: "M64 64C42 62 20 50 12 16", head: "M24 23L12 15L7 29" },
};

/** A loose, hand-drawn arrow that draws itself in: the line first, then the head. */
export function HandArrow({ direction = "down-right", className, delay = 0.35, weight = 2.4 }) {
  const arrow = ARROWS[direction];
  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: weight,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  return (
    <svg aria-hidden viewBox="0 0 72 72" className={clsx("size-[72px] overflow-visible", className)}>
      <motion.path
        d={arrow.line}
        {...stroke}
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={VIEW}
        transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1], delay }}
      />
      <motion.path
        d={arrow.head}
        {...stroke}
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={VIEW}
        transition={{ duration: 0.25, ease: "easeOut", delay: delay + 0.55 }}
      />
    </svg>
  );
}

/**
 * A note written in the margin, slightly tilted, with an arrow at the pointing end. Position it from outside
 * (it's usually absolute beside the thing it talks about); `arrow` says which way the arrow leaves the words,
 * or `null` for an aside with no arrow. `size="sm"` is for notes that sit inline beside small text.
 */
export function Handnote({ children, arrow = "down-right", tilt = -3, size = "md", className, delay = 0.2 }) {
  const before = arrow?.endsWith("left");
  const small = size === "sm";
  return (
    <motion.figure
      className={clsx("pointer-events-none flex items-start gap-1 text-hand select-none", className)}
      initial={{ opacity: 0, y: 6 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEW}
      transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1], delay }}
    >
      {arrow && before && (
        <HandArrow direction={arrow} className={arrowSize(small)} weight={small ? 3.4 : 2.4} delay={delay + 0.3} />
      )}
      <figcaption
        className={clsx(
          "font-hand font-medium tracking-[0.005em] text-balance",
          small ? "text-[19px] leading-[1.05]" : "text-[25px] leading-[1.05]",
        )}
        style={{ rotate: `${tilt}deg` }}
      >
        {children}
      </figcaption>
      {arrow && !before && (
        <HandArrow direction={arrow} className={arrowSize(small)} weight={small ? 3.4 : 2.4} delay={delay + 0.3} />
      )}
    </motion.figure>
  );
}

const arrowSize = (small) => clsx("shrink-0", small ? "mt-0.5 !size-10" : "mt-3");

/*
 * A loose loop drawn around something, the way you'd circle a number on a printout: it starts a little past
 * the top, goes round once and overshoots where it began.
 */
const LOOP = "M58 6C30 3 6 9 4 22C2 36 26 43 52 42C78 41 97 33 96 20C95 8 74 2 46 5";

/** A hand-drawn circle around a short thing, a number or a word, drawn in once when it comes into view. */
export function Circled({ children, className, delay = 0.3, color = "var(--scribble)" }) {
  return (
    <span className={clsx("relative inline-grid place-items-center", className)}>
      <span className="relative z-[1]">{children}</span>
      <svg
        aria-hidden
        viewBox="0 0 100 46"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -inset-x-[0.55em] -inset-y-[0.4em] h-[calc(100%+0.8em)] w-[calc(100%+1.1em)] overflow-visible"
      >
        <motion.path
          d={LOOP}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={{ strokeWidth: 2.2 }}
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={VIEW}
          transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1], delay }}
        />
      </svg>
    </span>
  );
}

/** A smooth wave this many units wide: one crest and one trough every 10 units, 2.25 units either side. */
function wave(width) {
  let d = "M0 5";
  for (let x = 0; x < width; x += 10) d += " c1.6 -3 3.4 -3 5 0 c1.6 3 3.4 3 5 0";
  return d;
}

/** One side of the divider's wave. Both sides draw outwards from the mark in the middle. */
function Wave({ flip }) {
  return (
    <motion.svg
      viewBox="0 0 180 10"
      className={clsx("h-2.5 w-[min(180px,30vw)]", flip && "-scale-x-100")}
      initial={{ clipPath: "inset(0 100% 0 0)" }}
      whileInView={{ clipPath: "inset(0 0% 0 0)" }}
      viewport={VIEW}
      transition={{ duration: 0.9, ease: [0.65, 0, 0.35, 1], delay: 0.15 }}
    >
      <path d={wave(180)} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </motion.svg>
  );
}

/** A pause between sections: a hand-drawn wave either side of the SkillHire mark. */
export function Squiggle({ className }) {
  return (
    <div aria-hidden className={clsx("flex items-center justify-center gap-3 text-ink-3/60", className)}>
      <Wave flip />
      <motion.img
        src="/brand/skillhire.svg"
        alt=""
        className="size-7 grayscale-[0.85]"
        initial={{ scale: 0.6, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 0.6 }}
        viewport={VIEW}
        transition={{ type: "spring", bounce: 0.35, duration: 0.6 }}
      />
      <Wave />
    </div>
  );
}
