import clsx from "clsx";
import { Check, FileText, Inbox, Loader2, UploadCloud, X } from "lucide-react";
import { motion } from "motion/react";
import { useId, useRef, useState } from "react";
import { Link } from "react-router";

import { initials } from "@/lib/format";

export function Card({ className, children, ...rest }) {
  return (
    <div className={clsx("card", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={clsx("flex items-start justify-between gap-4 px-6 pt-5 pb-4", className)}>
      <div className="min-w-0">
        <h3 className="text-title-3">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const tones = {
  neutral: "bg-fill text-ink-2",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  violet: "bg-violet-soft text-violet",
};

export function Badge({ tone = "neutral", children, dot, className }) {
  return (
    <span
      className={clsx(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium tracking-normal whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const avatarColors = [
  "from-[#5ac8fa] to-[#007aff]",
  "from-[#ff9f0a] to-[#ff375f]",
  "from-[#30d158] to-[#0a84ff]",
  "from-[#bf5af2] to-[#5e5ce6]",
  "from-[#ff6482] to-[#bf5af2]",
  "from-[#64d2ff] to-[#30d158]",
];

export function Avatar({ name, src, size = 40, className }) {
  const color = avatarColors[(name.charCodeAt(0) + name.length) % avatarColors.length];
  return src ? (
    <img
      src={src}
      alt={name}
      className={clsx("shrink-0 rounded-full object-cover", className)}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className={clsx(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold text-white",
        color,
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name) || "?"}
    </span>
  );
}

/**
 * Overlapping avatars. `ring` should match the surface behind them, so each face reads as cut out of the
 * one before it. `total` counts people beyond those passed in, for the "+N" at the end.
 */
export function AvatarStack({ people, size = 32, max = 4, total, ring = "ring-surface", className }) {
  const shown = people.slice(0, max);
  const extra = Math.max(0, (total ?? people.length) - shown.length);
  const overlap = { marginLeft: -Math.round(size * 0.26) };
  return (
    <span className={clsx("flex shrink-0 items-center", className)}>
      {shown.map((p, i) => (
        <span key={p.id ?? p.name} className={clsx("rounded-full ring-2", ring)} style={i ? overlap : undefined}>
          <Avatar name={p.name} src={p.avatar} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          className={clsx(
            "grid shrink-0 place-items-center rounded-full bg-surface font-semibold text-ink-2 tabular-nums ring-2 dark:bg-elevated",
            ring,
          )}
          style={{ ...overlap, width: size, height: size, fontSize: Math.max(11, size * 0.34) }}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}

/** A glossy app-icon tile, in the spirit of the Apple Store's feature icons. */
export function IconTile({ icon, gradient, size = 44, className, title }) {
  return (
    <span
      className={clsx(
        "relative grid shrink-0 place-items-center rounded-[28%] bg-gradient-to-b text-white [&>svg]:size-[50%]",
        size >= 32
          ? "shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_4px_10px_-4px_rgb(0_0_0/0.35)]"
          : "shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]",
        gradient,
        className,
      )}
      style={{ width: size, height: size }}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {icon}
    </span>
  );
}

/* Eight clearly different hues, so two companies side by side rarely share a colour. */
const orgColors = [
  "from-[#64d2ff] to-[#0a84ff]",
  "from-[#ffb340] to-[#ff7a1a]",
  "from-[#c4a5ff] to-[#8e5cf0]",
  "from-[#5de38a] to-[#1fae5b]",
  "from-[#ff8fb1] to-[#e8467c]",
  "from-[#5eead4] to-[#0d9488]",
  "from-[#93a8ff] to-[#4f5ee8]",
  "from-[#ff8a80] to-[#e5372c]",
];

function hash(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/* A company without a logo gets an app-icon style tile in a colour picked from its name. */
export function OrgLogo({ name, src, size = 44, className }) {
  return src ? (
    <img
      src={src}
      alt=""
      className={clsx("shrink-0 rounded-[22%] border border-hairline bg-surface object-cover", className)}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className={clsx(
        "grid shrink-0 place-items-center rounded-[26%] bg-gradient-to-br font-bold tracking-[-0.03em] text-white",
        "shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-1px_0_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.12)]",
        orgColors[hash(name) % orgColors.length],
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function Spinner({ className }) {
  return <Loader2 className={clsx("size-5 animate-spin text-ink-3", className)} />;
}

export function PageSpinner() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Spinner className="size-6" />
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={clsx("skeleton", className)} />;
}

export function EmptyState({ icon, title, body, action, className }) {
  return (
    <div className={clsx("flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="mb-5 grid size-16 place-items-center rounded-[20px] bg-gradient-to-b from-surface to-fill text-ink-3 shadow-card [&_svg]:size-7">
        {icon ?? <Inbox className="size-6" />}
      </div>
      <h3 className="text-title-3">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-[15px] text-ink-2">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Switch({ checked, onChange, label, description, disabled, className }) {
  const id = useId();
  const control = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative h-[31px] w-[51px] shrink-0 rounded-full p-[2px] transition-colors duration-200 focus-ring disabled:opacity-40",
        checked ? "bg-success" : "bg-fill-2",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 700, damping: 40 }}
        className={clsx(
          "block size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)]",
          checked && "ml-auto",
        )}
      />
    </button>
  );
  if (!label) return control;
  return (
    <div className={clsx("flex items-center justify-between gap-4", className)}>
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[15px]">{label}</span>
        {description && <span className="block text-[13px] text-ink-2">{description}</span>}
      </label>
      {control}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, description, disabled, round, className }) {
  return (
    <label
      className={clsx(
        "group flex cursor-pointer items-start gap-3",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <span className="relative mt-0.5">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
        />
        <span
          className={clsx(
            "grid size-[22px] place-items-center border-[1.5px] transition-all duration-150 peer-focus-visible:shadow-[var(--shadow-focus)]",
            round ? "rounded-full" : "rounded-[7px]",
            checked ? "border-accent bg-accent text-white" : "border-field/70 bg-surface group-hover:border-ink-2",
          )}
        >
          {checked && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      </span>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-[15px] leading-6">{label}</span>}
          {description && <span className="block text-[13px] text-ink-2">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function Segmented({ value, onChange, options, className, size = "md" }) {
  const id = useId();
  return (
    <div
      className={clsx(
        // On phones a long control scrolls sideways instead of pushing the page wider.
        "inline-flex max-w-full rounded-[10px] bg-fill p-[3px] max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden",
        className,
      )}
      role="tablist"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "relative flex shrink-0 items-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap transition-colors focus-ring",
            size === "sm" ? "h-7 px-3 text-[13px]" : "h-8 px-4 text-[14px]",
            value === option.value ? "text-ink" : "text-ink-2 hover:text-ink",
          )}
        >
          {value === option.value && (
            <motion.span
              layoutId={`seg-${id}`}
              transition={{ type: "spring", stiffness: 500, damping: 38 }}
              className="absolute inset-0 rounded-[8px] bg-surface shadow-[0_3px_8px_rgb(0_0_0/0.12),0_3px_1px_rgb(0_0_0/0.04)] dark:bg-elevated"
            />
          )}
          <span className="relative">{option.label}</span>
          {option.count !== undefined && (
            <span className="relative text-[12px] tabular-nums text-ink-3">{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ value, onChange, options, className }) {
  const id = useId();
  return (
    // The hairline is an inset shadow, not a border, so the row can scroll sideways on phones and the
    // active underline still sits on it.
    <div
      className={clsx(
        "flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--hairline)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      role="tablist"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "relative flex h-11 shrink-0 items-center gap-2 text-[15px] font-medium whitespace-nowrap transition-colors",
            value === option.value ? "text-ink" : "text-ink-2 hover:text-ink",
          )}
        >
          {option.label}
          {option.count !== undefined && (
            <span className="rounded-full bg-fill px-2 py-px text-[12px] tabular-nums text-ink-2">{option.count}</span>
          )}
          {value === option.value && (
            <motion.span layoutId={`tab-${id}`} className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink" />
          )}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow, className }) {
  return (
    <header className={clsx("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-[13px] font-medium text-ink-2">{eyebrow}</div>}
        <h1 className="text-title-1">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[17px] leading-[1.45] text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function StatTile({ label, value, hint, icon, tone = "accent", className }) {
  return (
    <Card className={clsx("p-5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-ink-2">{label}</span>
        {icon && <span className={clsx("grid size-8 place-items-center rounded-full", tones[tone])}>{icon}</span>}
      </div>
      <div className="mt-3 text-[34px] font-bold leading-none tracking-[-0.035em] tabular-nums">{value}</div>
      {hint && <div className="mt-2 text-[13px] text-ink-2">{hint}</div>}
    </Card>
  );
}

export function ProgressBar({ value, tone = "accent", className }) {
  const color = {
    accent: "bg-accent",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
    neutral: "bg-ink-3",
    violet: "bg-violet",
  }[tone];
  return (
    <div className={clsx("h-1.5 overflow-hidden rounded-full bg-fill", className)}>
      <motion.div
        className={clsx("h-full rounded-full", color)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 24 }}
      />
    </div>
  );
}

export function ProgressRing({ value, size = 56, stroke = 5, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(100, value) / 100) }}
          transition={{ type: "spring", stiffness: 80, damping: 20 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-[13px] font-semibold tabular-nums">{children}</div>
    </div>
  );
}

export function FileDrop({ label, hint, accept, file, existing, onFile, error, className }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  // Django keeps a clash-avoiding suffix on stored names ("resume_czsVd44.pdf"); people never chose it.
  const stored = existing ? decodeURIComponent(existing.split("/").pop()?.split("?")[0] ?? "") : "";
  const name = file?.name ?? stored.replace(/_[A-Za-z0-9]{7}(?=\.[^.]+$)/, "");
  return (
    <div className={clsx("@container", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f) onFile(f);
        }}
        className={clsx(
          "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-field border border-dashed px-4 py-4 transition-colors",
          error ? "border-danger" : over ? "border-accent bg-accent-soft" : "border-field/60",
        )}
      >
        <span
          className={clsx(
            "grid size-11 shrink-0 place-items-center rounded-xl",
            name ? "bg-accent-soft text-accent" : "bg-fill text-ink-3",
          )}
        >
          {name ? <FileText className="size-5" /> : <UploadCloud className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-medium">{name || label}</div>
          <div className="truncate text-[13px] text-ink-2">
            {name
              ? file
                ? `${(file.size / 1024 / 1024).toFixed(2)} MB · ready to upload`
                : "Uploaded"
              : (hint ?? "Drag a file here or browse")}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-3 @max-sm:basis-full @max-sm:justify-end">
          {existing && !file && (
            <a
              href={existing}
              target="_blank"
              rel="noreferrer"
              className="text-[14px] font-medium text-accent hover:underline"
            >
              View
            </a>
          )}
          {file && (
            <button
              type="button"
              onClick={() => onFile(null)}
              className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-fill"
              aria-label="Remove file"
            >
              <X className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="rounded-full bg-fill px-4 py-1.5 text-[14px] font-medium hover:bg-fill-2"
          >
            {name ? "Replace" : "Browse"}
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
      </div>
      {error && <p className="mt-1.5 px-4 text-[12px] text-danger">{error}</p>}
    </div>
  );
}

export function Divider({ className }) {
  return <div className={clsx("h-px bg-hairline", className)} />;
}

export function KeyValue({ label, children, className }) {
  return (
    <div className={className}>
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-medium">{children || <span className="text-ink-3">—</span>}</dd>
    </div>
  );
}

/**
 * A row of headline numbers on one card, divided by space rather than boxes. Give an item `to` to make it a
 * link, `live` for a pulsing dot beside its label.
 */
export function StatStrip({ items, className }) {
  return (
    <Card className={clsx("overflow-x-auto p-2 scrollbar-thin", className)}>
      <dl className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(128px, 1fr))` }}>
        {items.map((s) => {
          const body = (
            <>
              <dt className="flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap text-ink-2">
                {s.live && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
                {s.label}
              </dt>
              <dd className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={clsx(
                    "text-[32px] leading-none font-bold tracking-[-0.04em] tabular-nums",
                    s.tone === "success" && "text-success",
                    s.tone === "warning" && "text-warning",
                  )}
                >
                  {s.value}
                </span>
                {s.hint && <span className="truncate text-[13px] text-ink-3">{s.hint}</span>}
              </dd>
            </>
          );
          return s.to ? (
            <Link key={s.label} to={s.to} className="rounded-[16px] px-5 py-4 transition-colors hover:bg-fill/60">
              {body}
            </Link>
          ) : (
            <div key={s.label} className="px-5 py-4">
              {body}
            </div>
          );
        })}
      </dl>
    </Card>
  );
}
