import clsx from "clsx";
import { Link } from "react-router";

const MARK = "/brand/skillhire.svg";

/* The glass icon: an S-shaped route from application to hire, set in a glass tile. */
export function LogoMark({ size = 36, className }) {
  return (
    <img
      src={MARK}
      width={size}
      height={size}
      alt=""
      draggable={false}
      className={clsx("shrink-0 select-none", className)}
    />
  );
}

/* The wordmark scales with the icon beside it, so the lockup keeps its proportions at every size. */
export function Wordmark({ className, tagline = false, size = 36 }) {
  const text = Math.max(19, Math.round(size * 0.4));
  return (
    <span className={clsx("flex flex-col whitespace-nowrap", className)} style={{ fontSize: text }}>
      <span className="leading-[1.05]">
        <span className="font-bold tracking-[-0.04em]">Skill</span>
        <span className="font-display bg-gradient-to-r from-[#2997ff] via-[#5e5ce6] to-[#bf5af2] bg-clip-text pr-[0.08em] text-[1.3em] italic tracking-[-0.01em] text-transparent">
          Hire
        </span>
      </span>
      {tagline && (
        <span className="-mt-0.5 text-[max(10.5px,0.5em)] font-medium tracking-[0.01em] text-ink-3 max-sm:hidden">
          Hiring, end to end
        </span>
      )}
    </span>
  );
}

/*
 * reveal: the icon stands alone and the wordmark slides out from behind it on hover or focus.
 * Touch screens can't hover, and phones have room to spare, so there the wordmark always shows.
 */
export function Logo({ to = "/", className, size = 36, reveal = false, tagline = reveal }) {
  return (
    <Link
      to={to}
      aria-label="SkillHire home"
      className={clsx("group/logo relative inline-flex items-center rounded-2xl outline-none", className)}
    >
      <LogoMark
        size={size}
        className={clsx(
          "relative z-10 transition-transform duration-500 ease-[var(--ease-spring)]",
          "group-hover/logo:-rotate-[8deg] group-hover/logo:scale-[1.06] group-active/logo:scale-95",
          "group-focus-visible/logo:-rotate-[8deg]",
        )}
      />
      {reveal ? (
        <span
          className={clsx(
            "grid grid-cols-[0fr] transition-[grid-template-columns] duration-500 ease-[var(--ease-spring)]",
            "group-hover/logo:grid-cols-[1fr] group-focus-visible/logo:grid-cols-[1fr] [@media(hover:none)]:grid-cols-[1fr] max-sm:grid-cols-[1fr]",
          )}
        >
          <span className="overflow-hidden">
            <Wordmark
              tagline={tagline}
              size={size}
              className={clsx(
                "pl-[0.45em] opacity-0 blur-[6px] -translate-x-4 transition-[opacity,filter,translate] duration-500 ease-[var(--ease-spring)]",
                "group-hover/logo:translate-x-0 group-hover/logo:opacity-100 group-hover/logo:blur-none",
                "group-focus-visible/logo:translate-x-0 group-focus-visible/logo:opacity-100 group-focus-visible/logo:blur-none",
                "[@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100 [@media(hover:none)]:blur-none",
                "max-sm:translate-x-0 max-sm:opacity-100 max-sm:blur-none",
              )}
            />
          </span>
        </span>
      ) : (
        <Wordmark tagline={tagline} size={size} className="pl-[0.45em]" />
      )}
    </Link>
  );
}
