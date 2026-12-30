import clsx from "clsx";
import { useId } from "react";
import { Link } from "react-router";

/* An "S" drawn as a route with a start and an end: the path from applying to hired. */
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
          <stop offset="0" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${id}-fill)`} />
      <rect width="64" height="64" rx="18" fill={`url(#${id}-sheen)`} />
      <path
        d="M45 14H28a9 9 0 0 0 0 18h8a9 9 0 0 1 0 18H19"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="14" r="5.5" fill="#fff" />
      <circle cx="19" cy="50" r="5.5" fill="#fff" />
    </svg>
  );
}

export function Wordmark({ className }) {
  return (
    <span className={clsx("whitespace-nowrap text-[20px] leading-none", className)}>
      <span className="font-bold tracking-[-0.04em]">Skill</span>
      <span className="font-display bg-gradient-to-r from-[#2997ff] via-[#5e5ce6] to-[#bf5af2] bg-clip-text pr-[0.08em] text-[1.3em] italic tracking-[-0.01em] text-transparent">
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
