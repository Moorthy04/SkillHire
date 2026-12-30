import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { forwardRef } from "react";
import { Link } from "react-router";

const variants = {
  primary:
    "bg-accent text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(0_40_120/0.18)] hover:bg-accent-hover active:brightness-95",
  secondary: "bg-fill text-ink hover:bg-fill-2",
  ghost: "text-ink hover:bg-fill",
  outline: "border border-hairline bg-surface text-ink hover:bg-fill shadow-[0_1px_1px_rgb(0_0_0/0.03)]",
  danger: "bg-danger text-white hover:brightness-110",
  "danger-soft": "bg-danger-soft text-danger hover:brightness-95",
  success: "bg-success text-white hover:brightness-110",
  link: "text-accent hover:underline underline-offset-4 !px-0 !h-auto",
};

const sizes = {
  sm: "h-8 px-3.5 text-[13px] gap-1.5",
  md: "h-10 px-5 text-[15px] gap-2",
  lg: "h-12 px-7 text-[17px] gap-2",
};

export function buttonClass(variant = "primary", size = "md", className) {
  return clsx(
    "inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium tracking-[-0.01em] whitespace-nowrap",
    "transition-[background-color,color,box-shadow,transform,filter] duration-150 ease-[var(--ease-apple)] focus-ring",
    "active:scale-[0.97] active:duration-75 disabled:pointer-events-none disabled:opacity-40",
    variants[variant],
    sizes[size],
    className,
  );
}

export const Button = forwardRef(function Button(
  {
    variant = "primary",
    size = "md",
    loading,
    icon,
    iconRight,
    className,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

export function ButtonLink({ variant = "primary", size = "md", icon, iconRight, className, children, ...rest }) {
  return (
    <Link className={buttonClass(variant, size, typeof className === "string" ? className : undefined)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}

export function IconButton({ label, className, children, size = "md", ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        "grid shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-fill hover:text-ink focus-ring disabled:opacity-40",
        size === "sm" ? "size-8" : "size-10",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
