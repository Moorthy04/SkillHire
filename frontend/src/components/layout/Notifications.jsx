import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AlarmClock,
  BadgeCheck,
  Bell,
  CalendarClock,
  CalendarX,
  CheckCheck,
  ClipboardCheck,
  FileSignature,
  Gavel,
  PartyPopper,
  PlayCircle,
  Send,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { EmptyState, Scribble, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { ago } from "@/lib/format";

export function useUnreadCount() {
  return useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => api.get("/notifications/unread_count/"),
    refetchInterval: 30_000,
    select: (d) => d.count,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => (id === "all" ? api.post("/notifications/read_all/") : api.post(`/notifications/${id}/read/`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

/* Each kind of notice gets its own glyph and colour, so a glance says what happened. */
const KINDS = {
  new_applicant: { icon: UserPlus, tone: "bg-accent" },
  attempt_submitted: { icon: ClipboardCheck, tone: "bg-violet" },
  session_assigned: { icon: CalendarClock, tone: "bg-warning" },
  session_scheduled: { icon: CalendarClock, tone: "bg-warning" },
  session_cancelled: { icon: CalendarX, tone: "bg-ink-3" },
  round_open: { icon: PlayCircle, tone: "bg-accent" },
  round_reminder: { icon: AlarmClock, tone: "bg-warning" },
  round_deadline: { icon: CalendarClock, tone: "bg-accent" },
  qualified: { icon: BadgeCheck, tone: "bg-success" },
  not_qualified: { icon: XCircle, tone: "bg-ink-3" },
  applied: { icon: Send, tone: "bg-accent" },
  offer: { icon: FileSignature, tone: "bg-success" },
  offer_accepted: { icon: PartyPopper, tone: "bg-success" },
  offer_declined: { icon: XCircle, tone: "bg-danger" },
  offer_withdrawn: { icon: XCircle, tone: "bg-ink-3" },
};

function kindOf(kind) {
  if (KINDS[kind]) return KINDS[kind];
  if (kind?.startsWith("decision_")) return { icon: Gavel, tone: "bg-violet" };
  return { icon: Bell, tone: "bg-accent" };
}

export function NoticeIcon({ kind, size = 36 }) {
  const { icon: Icon, tone } = kindOf(kind);
  return (
    <span
      aria-hidden
      className={clsx(
        "grid shrink-0 place-items-center rounded-[11px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]",
        tone,
      )}
      style={{ width: size, height: size }}
    >
      <Icon style={{ width: size * 0.47, height: size * 0.47 }} />
    </span>
  );
}

/** Three notifications on their way: the same slabs, icon square and lines as the real ones. */
function NoticeSkeleton() {
  return (
    <div role="status" aria-label="Loading notifications" className="space-y-1.5">
      {["w-3/4", "w-2/3", "w-4/5"].map((w, i) => (
        <div key={i} className="platter flex items-start gap-3 rounded-[18px] p-3">
          <Skeleton className="size-9 shrink-0 !rounded-[11px]" />
          <div className="min-w-0 flex-1 space-y-2 pt-0.5">
            <Skeleton className={clsx("h-3.5 !rounded-full", w)} />
            <Skeleton className="h-3 w-full !rounded-full" />
            <Skeleton className="h-2.5 w-14 !rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** One notification. `platter` sets it on its own glass slab, as in the bell's panel. */
export function NotificationItem({ n, onOpen, platter }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={clsx(
        "flex w-full items-start gap-3 text-left focus-ring",
        platter ? "platter rounded-[18px] p-3" : "rounded-2xl px-3 py-3 transition-colors hover:bg-fill",
      )}
    >
      <NoticeIcon kind={n.kind} />
      <span className="min-w-0 flex-1">
        <span className={clsx("block text-[14px] leading-5 text-pretty", n.is_read ? "font-medium" : "font-semibold")}>
          {n.title}
        </span>
        {n.body && <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-ink-2">{n.body}</span>}
        <span className="mt-1 block text-[12px] text-ink-3">{ago(n.created_at)}</span>
      </span>
      <span
        aria-label={n.is_read ? undefined : "Unread"}
        className={clsx("mt-2 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-accent")}
      />
    </button>
  );
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const navigate = useNavigate();
  const { data: unread = 0 } = useUnreadCount();
  const markRead = useMarkRead();
  const list = useQuery({
    queryKey: ["notifications", "recent"],
    queryFn: () => api.get("/notifications/?page_size=8"),
    enabled: open,
  });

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

  const openItem = (n) => {
    if (!n.is_read) markRead.mutate(n.id);
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className="relative grid size-10 place-items-center rounded-full text-ink-2 transition-colors hover:bg-fill hover:text-ink focus-ring"
      >
        <Bell className="size-[19px]" />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute top-1.5 right-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white ring-2 ring-canvas"
            >
              {unread > 99 ? "99+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            className="material-thin fixed inset-x-3 top-16 z-50 origin-top overflow-hidden rounded-[28px] sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[400px] sm:origin-top-right"
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2.5">
              <h3 className="text-[17px] font-semibold tracking-[-0.02em]">Notifications</h3>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markRead.mutate("all")}
                  className="flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
                >
                  <CheckCheck className="size-3.5" /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-[440px] space-y-1.5 overflow-y-auto overscroll-contain px-2 pb-2 scrollbar-thin">
              {list.isPending ? (
                <NoticeSkeleton />
              ) : list.data?.results.length ? (
                list.data.results.map((n) => <NotificationItem key={n.id} n={n} onOpen={openItem} platter />)
              ) : (
                <EmptyState
                  icon={<Bell className="size-6" />}
                  title={
                    <>
                      You're all <Scribble>caught up</Scribble>
                    </>
                  }
                  className="!py-10"
                />
              )}
            </div>
            <div className="px-2 pt-0.5 pb-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/notifications");
                }}
                className="platter w-full rounded-[18px] py-2.5 text-[14px] font-semibold text-accent focus-ring"
              >
                See all
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ live notices */

const SEEN_KEY = "skillhire.notices.seen";
const STAY_MS = 7000;

/**
 * New notifications float in at the bottom right as they arrive, the way macOS shows them, then leave on their
 * own. Only ones that arrive while the app is open: what came in before waits in the bell.
 */
export function LiveNotices() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const markRead = useMarkRead();
  const [notices, setNotices] = useState([]);
  const latest = useQuery({
    queryKey: ["notifications", "latest"],
    queryFn: () => api.get("/notifications/?page_size=5"),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    const list = latest.data?.results;
    if (!list) return;
    const top = list.reduce((max, n) => Math.max(max, n.id), 0);
    const seen = Number(sessionStorage.getItem(SEEN_KEY));
    sessionStorage.setItem(SEEN_KEY, String(Math.max(top, seen || 0)));
    if (!seen) return; // first look this session: everything so far is old news
    const fresh = list.filter((n) => n.id > seen && !n.is_read);
    if (!fresh.length) return;
    qc.invalidateQueries({ queryKey: ["notifications", "unread"] });
    qc.invalidateQueries({ queryKey: ["notifications", "recent"] });
    // A notice usually means the board moved, so the lists behind it refresh too.
    qc.invalidateQueries({ queryKey: ["hr"] });
    setNotices((now) => [...fresh.slice(0, 3).reverse(), ...now].slice(0, 3));
  }, [latest.data, qc]);

  const dismiss = useCallback((id) => setNotices((now) => now.filter((n) => n.id !== id)), []);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[90] flex flex-col items-end gap-2.5 sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      <AnimatePresence initial={false}>
        {notices.map((n) => (
          <Notice
            key={n.id}
            n={n}
            onDismiss={dismiss}
            onOpen={() => {
              markRead.mutate(n.id);
              dismiss(n.id);
              if (n.link) navigate(n.link);
            }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Notice({ n, onOpen, onDismiss }) {
  const [hover, setHover] = useState(false);
  // Resting a pointer on a notice keeps it; it leaves a few seconds after the pointer does.
  useEffect(() => {
    if (hover) return;
    const t = window.setTimeout(() => onDismiss(n.id), STAY_MS);
    return () => window.clearTimeout(t);
  }, [hover, n.id, onDismiss]);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.22 } }}
      transition={{ type: "spring", bounce: 0.22, duration: 0.6 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="material-thin group pointer-events-auto relative w-full rounded-[22px] sm:w-[360px]"
    >
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 p-3.5 pr-10 text-left focus-ring rounded-[20px]">
        <NoticeIcon kind={n.kind} />
        <span className="min-w-0">
          <span className="block text-[14px] leading-5 font-semibold text-pretty">{n.title}</span>
          {n.body && <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-ink-2">{n.body}</span>}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onDismiss(n.id)}
        aria-label="Dismiss"
        className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full text-ink-3 transition-[opacity,background-color] hover:bg-fill hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </motion.div>
  );
}
