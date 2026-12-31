import clsx from "clsx";
import { Check, ChevronDown, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "./Button";
import { Textarea } from "./Field";

const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };

export function Modal({ open, onClose, title, description, children, footer, size = "md", side }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      panel.current?.querySelector("input,textarea,button[data-autofocus]")?.focus();
    }, 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={clsx(
            "fixed inset-0 z-[100] flex",
            side ? "justify-end" : "items-end justify-center sm:items-center sm:p-6",
          )}
        >
          <motion.div
            className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal
            initial={side ? { x: "100%" } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={side ? { x: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={side ? { x: "100%" } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 38, mass: 0.9 }}
            className={clsx(
              "material relative flex max-h-[92vh] w-full flex-col",
              side ? "h-full max-h-none max-w-2xl" : clsx(widths[size], "rounded-t-sheet sm:rounded-sheet"),
            )}
          >
            {(title || description) && (
              <div className="flex items-start justify-between gap-4 px-7 pt-6 pb-2">
                <div className="min-w-0">
                  {title && <h2 className="text-title-2">{title}</h2>}
                  {description && <p className="mt-1 text-[15px] text-ink-2">{description}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="-mr-2 grid size-8 shrink-0 place-items-center rounded-full bg-fill text-ink-2 transition-colors hover:bg-fill-2"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto px-7 py-4 scrollbar-thin">{children}</div>
            {footer && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-hairline px-7 py-4">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

const ConfirmContext = createContext(async () => false);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const [reason, setReason] = useState("");

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setReason("");
        setState({ ...options, resolve });
      }),
    [],
  );

  const close = (value) => {
    state?.resolve(value);
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        size="sm"
        title={state?.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button
              data-autofocus
              variant={state?.danger ? "danger" : "primary"}
              disabled={!!state?.reason?.required && !reason.trim()}
              onClick={() => close(state?.reason ? reason.trim() || true : true)}
            >
              {state?.confirm ?? "Continue"}
            </Button>
          </>
        }
      >
        {state?.body && <div className="text-[15px] text-ink-2">{state.body}</div>}
        {state?.reason && (
          <Textarea
            containerClassName="mt-4"
            label={state.reason.label}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minRows={3}
          />
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);

/** A small anchored dropdown menu. */
export function Menu({ trigger, items, align = "right" }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !root.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      {trigger({ onClick: () => setOpen((o) => !o), "aria-expanded": open })}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className={clsx(
              "material absolute z-50 mt-2 max-h-[min(420px,70vh)] min-w-52 overflow-y-auto overscroll-contain rounded-2xl p-1.5",
              align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left",
            )}
          >
            {items.map((item, i) =>
              item === "divider" ? (
                <div key={i} className="my-1 h-px bg-hairline" />
              ) : item.render ? (
                <div key={i}>{item.render()}</div>
              ) : (
                <button
                  key={i}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                  className={clsx(
                    "flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[14px] transition-colors hover:bg-fill disabled:opacity-40",
                    item.danger ? "text-danger" : "text-ink",
                  )}
                >
                  {item.icon && <span className="text-ink-2 [&>svg]:size-4">{item.icon}</span>}
                  {item.label}
                  {item.checked && <Check className="ml-auto size-4 text-accent" strokeWidth={2.5} />}
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * A filter that reads as a pill ("All jobs ⌄") and opens a menu of choices with a tick on the current one.
 * For narrowing a list; form fields that collect data stay outlined Selects.
 */
export function FilterSelect({ value, onChange, options, label, align = "left" }) {
  const current = options.find((o) => o.value === value) ?? options[0];
  const active = value !== options[0]?.value;
  return (
    <Menu
      align={align}
      trigger={(p) => (
        <button
          type="button"
          aria-label={label}
          className={clsx(
            "flex h-9 max-w-64 items-center gap-1 rounded-full pr-2.5 pl-3.5 text-[14px] font-medium transition-colors focus-ring",
            active ? "bg-ink text-canvas" : "bg-fill text-ink hover:bg-fill-2",
          )}
          {...p}
        >
          <span className="truncate">{current?.label}</span>
          <ChevronDown className="size-4 shrink-0 opacity-70" />
        </button>
      )}
      items={options.map((o) => ({
        label: o.label,
        icon: o.value === value ? <Check className="text-accent" /> : <span className="block size-4" />,
        onClick: () => onChange(o.value),
      }))}
    />
  );
}
