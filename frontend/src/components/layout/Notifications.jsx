import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Bell, CheckCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { EmptyState, Spinner } from "@/components/ui";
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

export function NotificationItem({ n, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className="flex w-full gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-fill"
    >
      <span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-accent")} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium leading-5">{n.title}</span>
        {n.body && <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-ink-2">{n.body}</span>}
        <span className="mt-1 block text-[12px] text-ink-3">{ago(n.created_at)}</span>
      </span>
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
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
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
        className="relative grid size-10 place-items-center rounded-full text-ink-2 transition-colors hover:bg-fill hover:text-ink"
      >
        <Bell className="size-[19px]" />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute right-1.5 top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white ring-2 ring-canvas"
            >
              {unread > 99 ? "99+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
            className="absolute right-0 z-50 mt-2 w-[380px] max-w-[calc(100vw-2rem)] origin-top-right rounded-3xl border border-hairline bg-elevated/95 shadow-float backdrop-blur-xl"
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <h3 className="text-headline">Notifications</h3>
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
            <div className="max-h-[420px] overflow-y-auto px-2 pb-2 scrollbar-thin">
              {list.isPending ? (
                <div className="grid h-32 place-items-center">
                  <Spinner />
                </div>
              ) : list.data?.results.length ? (
                list.data.results.map((n) => <NotificationItem key={n.id} n={n} onOpen={openItem} />)
              ) : (
                <EmptyState icon={<Bell className="size-6" />} title="You're all caught up" className="!py-10" />
              )}
            </div>
            <div className="border-t border-hairline p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/notifications");
                }}
                className="w-full rounded-xl py-2 text-[14px] font-medium text-accent hover:bg-fill"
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
