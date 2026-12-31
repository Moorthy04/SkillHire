import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Camera } from "lucide-react";
import { useId, useRef } from "react";
import { toast } from "sonner";

import { Avatar, Button, Modal, Skeleton } from "@/components/ui";
import { api, ApiError, errorMessage, toFormData } from "@/lib/api";

/* The building blocks both profile pages share: candidates' and recruiters'. */

/** A profile section: a heading, an optional action on the right, then its content. */
export function ProfileSection({ title, action, children, className }) {
  return (
    <section className={clsx("card p-6 sm:p-8", className)}>
      <div className="mb-5 flex min-h-8 items-center justify-between gap-4">
        <h2 className="text-title-3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Icon-led facts, like the details under a LeetCode avatar. Items: { icon, text, href? }. */
export function FactList({ items, className }) {
  return (
    <ul className={clsx("space-y-3", className)}>
      {items.map(({ icon: Icon, text, href, label }) => (
        <li key={text}>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label ? `${label}: ${text}` : undefined}
              className="group flex items-start gap-3 text-[14px] leading-5"
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-ink-2" />
              <span className="min-w-0 text-ink group-hover:underline [overflow-wrap:anywhere]">{text}</span>
            </a>
          ) : (
            <div className="flex items-start gap-3 text-[14px] leading-5">
              <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" />
              <span className="min-w-0 text-ink-2 [overflow-wrap:anywhere]">{text}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** "github.com/riyasharma" from a full URL, the way people say links out loud. */
export function shortUrl(url) {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`;
  } catch {
    return url;
  }
}

/** A big avatar with a camera button that uploads a new photo straight away. */
export function AvatarPicker({ person, size = 80, onSaved }) {
  const input = useRef(null);
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: (file) => api.patch("/auth/me/", toFormData({ avatar: file })),
    onSuccess: (me) => {
      qc.setQueryData(["me"], me);
      onSaved?.(me);
      toast.success("Photo updated");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const label = person.avatar ? "Change photo" : "Add a photo";
  return (
    <div className="relative shrink-0">
      <Avatar name={person.full_name} src={person.avatar} size={size} />
      {upload.isPending && (
        <span role="status" aria-label="Uploading photo" className="absolute inset-0 overflow-hidden rounded-full">
          <Skeleton className="size-full !rounded-none !bg-black/30" />
        </span>
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={label}
        title={label}
        className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full bg-elevated text-ink shadow-[0_1px_3px_rgb(0_0_0/0.18)] ring-1 ring-hairline transition-transform hover:scale-105 focus-ring"
      >
        <Camera className="size-4" />
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Field errors from an API error, keyed by field name. */
export function errorsFrom(e) {
  if (!(e instanceof ApiError)) return {};
  return Object.fromEntries(
    Object.entries(e.errors).flatMap(([k, v]) =>
      Array.isArray(v) ? [[k, String(v[0])]] : typeof v === "string" ? [[k, v]] : [],
    ),
  );
}

/** An edit sheet whose fields form one form, so Return saves it. `extra` sits at the far left of the footer. */
export function FormSheet({ open, onClose, title, description, saving, onSave, extra, children }) {
  const id = useId();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          {extra && <div className="mr-auto">{extra}</div>}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={id} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form
        id={id}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
        className="pb-2"
      >
        {children}
      </form>
    </Modal>
  );
}

/** Blank-state row inside a section: a line of guidance and the action that fills it. */
export function Blank({ children, action, onClick }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl bg-fill/60 px-5 py-4">
      <p className="min-w-0 text-[15px] text-ink-2">{children}</p>
      <button
        type="button"
        onClick={onClick}
        className="text-[15px] font-medium whitespace-nowrap text-accent hover:underline"
      >
        {action}
      </button>
    </div>
  );
}
