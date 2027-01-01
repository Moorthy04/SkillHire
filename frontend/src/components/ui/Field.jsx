/**
 * Outlined floating-label fields.
 *
 * Resting: a thin grey outline with the label inside, acting as the placeholder.
 * Focused: the outline thickens to the accent colour and the label shrinks onto the top edge,
 * where a notch opens in the outline behind it. Filled: the label stays up, the outline goes back to grey.
 * The notch is a real <legend> gap in a <fieldset>, so it works on any background, including glass.
 */
import clsx from "clsx";
import { AlertCircle, ChevronDown, Eye, EyeOff, Search, X } from "lucide-react";
import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";

export function FieldShell({
  label,
  id,
  floated,
  focused,
  error,
  hint,
  disabled,
  multiline,
  dense,
  leading,
  trailing,
  required,
  className,
  children,
}) {
  const tone = error ? "error" : focused ? "focus" : "rest";
  return (
    <div className={clsx(!/(^|\s)w-/.test(className ?? "") && "w-full", className)}>
      <div
        className={clsx(
          "group relative flex rounded-field transition-opacity",
          multiline ? "items-start" : clsx(dense ? "h-12" : "h-14", "items-center"),
          disabled && "opacity-50",
        )}
        data-floated={floated}
        data-tone={tone}
      >
        {leading && <span className={clsx("flex shrink-0 pl-4 text-ink-3", multiline && "pt-4")}>{leading}</span>}
        {children}
        {trailing && <span className={clsx("flex shrink-0 items-center pr-2", multiline && "pt-3")}>{trailing}</span>}

        <label
          htmlFor={id}
          className={clsx(
            "pointer-events-none absolute left-4 z-[1] max-w-[calc(100%-2rem)] origin-left truncate text-[16px] leading-6",
            "transition-[translate,scale,color,top,left] duration-200 ease-[var(--ease-apple)]",
            multiline ? "top-4" : "top-1/2 -translate-y-1/2",
            leading && !floated && "left-12",
            floated && "top-0! -translate-y-1/2! scale-75",
            tone === "error" ? "text-danger" : tone === "focus" ? "text-accent" : "text-ink-2",
          )}
        >
          {label}
          {required && <span aria-hidden> *</span>}
        </label>

        <fieldset
          aria-hidden
          className={clsx(
            "pointer-events-none absolute inset-x-0 -top-[6px] bottom-0 m-0 rounded-field border text-left",
            "transition-[border-color,border-width] duration-150",
            tone === "error" && "border-danger",
            tone === "focus" && "border-accent",
            tone === "rest" && "border-field/60 group-hover:border-ink-2",
            focused ? "border-2 px-[10px]" : "px-[11px]",
          )}
        >
          <legend
            className={clsx(
              "invisible block h-3 w-auto overflow-hidden whitespace-nowrap p-0 text-[12px] leading-3",
              floated
                ? "max-w-full transition-[max-width] delay-[50ms] duration-100"
                : "max-w-[0.01px] transition-[max-width] duration-[50ms]",
            )}
          >
            <span className="px-1">
              {label}
              {required && " *"}
            </span>
          </legend>
        </fieldset>
      </div>
      <AnimatePresence initial={false}>
        {(error || hint) && (
          <motion.p
            key={error ? "error" : "hint"}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={clsx(
              "mt-1.5 flex items-start gap-1.5 px-4 text-[12px] leading-4",
              error ? "text-danger" : "text-ink-2",
            )}
          >
            {error && <AlertCircle className="mt-px size-3.5 shrink-0" />}
            <span>{error || hint}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

const inputBase =
  "peer relative z-0 h-full w-full min-w-0 bg-transparent px-4 text-[16px] text-ink outline-none placeholder:text-transparent " +
  "disabled:cursor-not-allowed [&:-webkit-autofill]:[transition:background-color_9999s] " +
  "[&::-webkit-calendar-picker-indicator]:opacity-60 [&::-webkit-calendar-picker-indicator]:cursor-pointer";

function useFloat(value, defaultValue, alwaysFloat) {
  const [focused, setFocused] = useState(false);
  const [filled, setFilled] = useState(() => hasValue(value ?? defaultValue));
  useEffect(() => {
    if (value !== undefined) setFilled(hasValue(value));
  }, [value]);
  return { focused, setFocused, filled, setFilled, floated: alwaysFloat || focused || filled };
}

function hasValue(v) {
  return v !== undefined && v !== null && String(v) !== "";
}

const ALWAYS_FLOAT = new Set(["file"]);
/* Empty date pickers would show the browser's "dd/mm/yyyy" mask under the label; hide it until focus. */
const DATE_LIKE = new Set(["date", "datetime-local", "time", "month", "week"]);

export const Input = forwardRef(function Input(
  {
    label,
    error,
    hint,
    leading,
    trailing,
    containerClassName,
    className,
    type = "text",
    id,
    onFocus,
    onBlur,
    onChange,
    required,
    disabled,
    dense,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const inner = useRef(null);
  useImperativeHandle(ref, () => inner.current);
  const [reveal, setReveal] = useState(false);
  const { focused, setFocused, setFilled, floated } = useFloat(rest.value, rest.defaultValue, ALWAYS_FLOAT.has(type));

  // Browser autofill and react-hook-form's reset() change the value without a React change event.
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const sync = () => setFilled(el.value !== "" || el.matches(":autofill"));
    sync();
    const t = window.setTimeout(sync, 120);
    return () => window.clearTimeout(t);
  });

  const isPassword = type === "password";
  return (
    <FieldShell
      label={label}
      id={inputId}
      floated={floated}
      focused={focused}
      error={error}
      hint={hint}
      disabled={disabled}
      dense={dense}
      leading={leading}
      required={required}
      className={containerClassName}
      trailing={
        isPassword ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setReveal((r) => !r)}
            className="grid size-10 place-items-center rounded-full text-ink-3 transition-colors hover:bg-fill hover:text-ink"
            aria-label={reveal ? "Hide password" : "Show password"}
          >
            {reveal ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        ) : (
          trailing
        )
      }
    >
      <input
        ref={inner}
        id={inputId}
        type={isPassword && reveal ? "text" : type}
        placeholder=" "
        aria-invalid={!!error}
        required={required}
        disabled={disabled}
        className={clsx(
          inputBase,
          leading && "pl-3",
          (trailing || isPassword) && "pr-1",
          DATE_LIKE.has(type) && !floated && "text-transparent",
          className,
        )}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          setFilled(e.target.value !== "");
          onBlur?.(e);
        }}
        onChange={(e) => {
          setFilled(e.target.value !== "");
          onChange?.(e);
        }}
        {...rest}
      />
    </FieldShell>
  );
});

export const Textarea = forwardRef(function Textarea(
  {
    label,
    error,
    hint,
    containerClassName,
    className,
    id,
    onFocus,
    onBlur,
    onChange,
    minRows = 4,
    required,
    disabled,
    ...rest
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const inner = useRef(null);
  useImperativeHandle(ref, () => inner.current);
  const { focused, setFocused, setFilled, floated } = useFloat(rest.value, rest.defaultValue, false);

  const grow = () => {
    const el = inner.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(() => {
    const el = inner.current;
    if (el) setFilled(el.value !== "");
    grow();
  });

  return (
    <FieldShell
      label={label}
      id={inputId}
      floated={floated}
      focused={focused}
      error={error}
      hint={hint}
      disabled={disabled}
      required={required}
      multiline
      className={containerClassName}
    >
      <textarea
        ref={inner}
        id={inputId}
        rows={minRows}
        placeholder=" "
        aria-invalid={!!error}
        required={required}
        disabled={disabled}
        className={clsx(
          "relative z-0 w-full resize-none bg-transparent px-4 pb-3 pt-4 text-[16px] leading-6 text-ink outline-none scrollbar-thin",
          className,
        )}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          setFilled(e.target.value !== "");
          onBlur?.(e);
        }}
        onChange={(e) => {
          setFilled(e.target.value !== "");
          grow();
          onChange?.(e);
        }}
        {...rest}
      />
    </FieldShell>
  );
});

/** A floating-label select with an animated, keyboard-friendly popover list. */
export function Select({ label, value, onChange, options, error, hint, disabled, required, className, name }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState(null);
  const root = useRef(null);
  const button = useRef(null);
  const list = useRef(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!root.current?.contains(e.target) && !list.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  // The list floats above everything (dialogs clip their content), so it follows the field on scroll and resize,
  // and opens upwards when there isn't room below.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = root.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.top - 64;
      const above = r.top - 8;
      const up = below < 200 && above > below;
      setPlace({ left: r.left, width: r.width, top: up ? undefined : r.top + 60, bottom: up ? window.innerHeight - r.top + 4 : undefined,
        maxHeight: Math.max(120, Math.min(288, (up ? above : below) - 8)), up });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open]);

  const openList = () => {
    if (disabled) return;
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };

  const choose = (option) => {
    onChange(option.value);
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (e) => {
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      openList();
      return;
    }
    if (!open) return;
    if (e.key === "Escape") setOpen(false);
    if (e.key === "ArrowDown") setActive((a) => Math.min(options.length - 1, a + 1));
    if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (options[active]) choose(options[active]);
    }
    if (["ArrowDown", "ArrowUp"].includes(e.key)) e.preventDefault();
  };

  return (
    <div ref={root} className={clsx("relative", className)}>
      <FieldShell
        label={label}
        id={id}
        floated={!!selected || open}
        focused={open}
        error={error}
        hint={hint}
        disabled={disabled}
        required={required}
        trailing={
          <ChevronDown
            className={clsx("mr-2 size-[18px] text-ink-3 transition-transform duration-200", open && "rotate-180")}
          />
        }
      >
        <button
          ref={button}
          id={id}
          name={name}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
          className="relative z-0 flex h-full w-full min-w-0 items-center gap-2 bg-transparent px-4 text-left text-[16px] text-ink outline-none"
        >
          {selected?.icon}
          <span className="truncate">{selected?.label ?? ""}</span>
        </button>
      </FieldShell>
      {createPortal(
        <AnimatePresence>
          {open && place && (
            <motion.ul
              ref={list}
              role="listbox"
              initial={{ opacity: 0, y: place.up ? 6 : -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: place.up ? 4 : -4, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 520, damping: 34, mass: 0.6 }}
              style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
              className={clsx(
                "fixed z-[300] overflow-auto rounded-2xl border border-hairline bg-elevated p-1.5 shadow-float scrollbar-thin",
                place.up ? "origin-bottom" : "origin-top",
            )}
            >
              {options.map((option, index) => (
                <li
                  key={String(option.value)}
                  role="option"
                  aria-selected={option.value === value}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(option)}
                  className={clsx(
                    "flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px]",
                    index === active && "bg-fill",
                )}
                >
                  {option.icon && <span className="text-ink-2">{option.icon}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{option.label}</span>
                    {option.description && <span className="block truncate text-caption">{option.description}</span>}
                  </span>
                  {option.value === value && <span className="size-1.5 rounded-full bg-accent" />}
                </li>
              ))}
              {options.length === 0 && <li className="px-3 py-2.5 text-caption">Nothing to choose from yet</li>}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

/** Chips inside a floating-label field. Enter or comma adds; backspace removes the last one. */
export function TagInput({
  label,
  value,
  onChange,
  suggestions = [],
  error,
  hint,
  disabled,
  required,
  max = 30,
  className,
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const input = useRef(null);
  const matches = text
    ? suggestions.filter((s) => s.toLowerCase().includes(text.toLowerCase()) && !value.includes(s)).slice(0, 6)
    : [];

  const add = (raw) => {
    const tag = raw.trim().replace(/,$/, "");
    if (!tag || value.some((v) => v.toLowerCase() === tag.toLowerCase()) || value.length >= max) return;
    onChange([...value, tag]);
    setText("");
  };

  return (
    <div className={clsx("relative", className)}>
      <FieldShell
        label={label}
        id={id}
        floated={focused || value.length > 0 || text !== ""}
        focused={focused}
        error={error}
        hint={hint}
        disabled={disabled}
        required={required}
        multiline
      >
        <div
          className="relative z-0 flex min-h-14 w-full flex-wrap items-center gap-1.5 px-3 py-3"
          onClick={() => input.current?.focus()}
        >
          {value.map((tag) => (
            <span
              key={tag}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-fill pl-3 pr-1 text-[14px] text-ink"
            >
              {tag}
              <button
                type="button"
                className="grid size-5 place-items-center rounded-full text-ink-3 hover:bg-fill-2 hover:text-ink"
                onClick={() => onChange(value.filter((v) => v !== tag))}
                aria-label={`Remove ${tag}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            ref={input}
            id={id}
            value={text}
            disabled={disabled}
            onChange={(e) => {
              const v = e.target.value;
              if (v.endsWith(",")) add(v);
              else setText(v);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(text);
              }
              if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              add(text);
            }}
            className="h-7 min-w-24 flex-1 bg-transparent px-1 text-[16px] text-ink outline-none"
          />
        </div>
      </FieldShell>
      {focused && matches.length > 0 && (
        <ul className="absolute inset-x-0 z-50 mt-1 rounded-2xl border border-hairline bg-elevated p-1.5 shadow-float">
          {matches.map((m) => (
            <li
              key={m}
              onMouseDown={(e) => {
                e.preventDefault();
                add(m);
              }}
              className="cursor-pointer rounded-[10px] px-3 py-2 text-[15px] hover:bg-fill"
            >
              {m}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * A toolbar search pill, like the one in Finder or the App Store: filled, no outline, the magnifier
 * leading and a clear button once there's text. Form fields stay outlined; this is for filtering lists.
 */
export function SearchField({ value, onChange, placeholder = "Search", className, autoFocus }) {
  const ref = useRef(null);
  return (
    <label
      className={clsx(
        "group/search relative flex h-9 items-center rounded-full bg-fill transition-[background-color,box-shadow] duration-200 focus-within:bg-surface focus-within:shadow-[0_0_0_1px_var(--accent),var(--shadow-focus)] dark:focus-within:bg-elevated",
        className,
      )}
    >
      <Search className="pointer-events-none absolute left-3 size-4 text-ink-3" strokeWidth={2.25} />
      <input
        ref={ref}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && value && (e.preventDefault(), onChange(""))}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full w-full min-w-0 bg-transparent pr-8 pl-9 text-[14px] text-ink outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          className="absolute right-2 grid size-5 place-items-center rounded-full bg-ink-3/60 text-surface transition-colors hover:bg-ink-2"
          aria-label="Clear search"
        >
          <X className="size-3" strokeWidth={3} />
        </button>
      )}
    </label>
  );
}
