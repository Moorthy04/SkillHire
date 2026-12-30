import clsx from "clsx";
import { Link } from "react-router";

export function LogoMark({ size = 28, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={clsx("shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="sh-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2997ff" />
          <stop offset="1" stopColor="#0058c7" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#sh-g)" />
      <path
        d="M41.5 23.2c-1.9-2.6-5.2-4.2-9.3-4.2-6 0-10.2 3.3-10.2 8 0 4.4 3.2 6.5 9.4 7.8 4.6 1 6.2 1.9 6.2 3.8 0 2-2.1 3.4-5.4 3.4-3.4 0-6-1.5-7.6-4l-3.9 2.9c2.2 3.6 6.4 5.6 11.4 5.6 6.5 0 10.9-3.4 10.9-8.4 0-4.5-3-6.6-9.6-8-4.4-.9-6-1.8-6-3.6 0-1.8 1.9-3 4.6-3 2.7 0 4.8 1.1 6.1 3l3.4-3.3z"
        fill="#fff"
      />
    </svg>
  );
}

export function Logo({ to = "/", className }) {
  return (
    <Link to={to} className={clsx("flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em]", className)}>
      <LogoMark />
      SkillHire
    </Link>
  );
}
