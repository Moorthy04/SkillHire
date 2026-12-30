import clsx from "clsx";
import { useId } from "react";
import { Link } from "react-router";

/* A check (hired) with a spark (skill) on the brand gradient tile. */
export function LogoMark({ size = 30, className }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={clsx("shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2997ff" />
          <stop offset="0.55" stopColor="#5e5ce6" />
          <stop offset="1" stopColor="#bf5af2" />
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${id}-fill)`} />
      <rect width="64" height="64" rx="18" fill={`url(#${id}-sheen)`} />
      <path
        d="M17 34.5 26.5 44 44 25"
        fill="none"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M49 9.5c.6 3.6 1.9 4.9 5.5 5.5-3.6.6-4.9 1.9-5.5 5.5-.6-3.6-1.9-4.9-5.5-5.5 3.6-.6 4.9-1.9 5.5-5.5z" fill="#fff" />
    </svg>
  );
}

export function Wordmark({ className }) {
  return (
    <span className={clsx("whitespace-nowrap text-[20px] leading-none", className)}>
      <span className="font-bold tracking-[-0.035em]">Skill</span>
      <span className="font-display bg-gradient-to-r from-[#2997ff] via-[#5e5ce6] to-[#bf5af2] bg-clip-text pr-[0.08em] text-[1.22em] italic tracking-[-0.01em] text-transparent">
        Hire
      </span>
    </span>
  );
}

export function Logo({ to = "/", className }) {
  return (
    <Link to={to} aria-label="SkillHire home" className={clsx("flex items-center gap-2.5", className)}>
      <LogoMark />
      <Wordmark />
    </Link>
  );
}
