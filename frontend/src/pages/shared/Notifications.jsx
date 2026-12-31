import { useInfiniteQuery } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { useTitle } from "@/components/domain";
import { NotificationItem, useMarkRead, useUnreadCount } from "@/components/layout/Notifications";
import { Button, Card, EmptyState, PageHeader, Scribble, Segmented, Skeleton } from "@/components/ui";
import { api, qs } from "@/lib/api";

export default function SharedNotifications() {
  useTitle("Notifications");
  const [filter, setFilter] = useState("all");
  const navigate = useNavigate();
  const markRead = useMarkRead();
  const { data: unread = 0 } = useUnreadCount();

  const query = useInfiniteQuery({
    queryKey: ["notifications", "page", filter],
    queryFn: ({ pageParam }) =>
      api.get(`/notifications/${qs({ is_read: filter === "unread" ? "false" : undefined, page: pageParam })}`),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  });
  const items = query.data?.pages.flatMap((p) => p.results) ?? [];

  const open = (n) => {
    if (!n.is_read) markRead.mutate(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle={
          unread ? (
            `${unread} unread`
          ) : (
            <>
              You're all <Scribble>caught up</Scribble>.
            </>
          )
        }
        actions={
          unread > 0 && (
            <Button
              variant="secondary"
              size="sm"
              icon={<CheckCheck className="size-4" />}
              loading={markRead.isPending}
              onClick={() => markRead.mutate("all")}
            >
              Mark all read
            </Button>
          )
        }
      />
      <Segmented
        className="mb-4"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread", count: unread || undefined },
        ]}
      />
      <Card className="p-2">
        {query.isPending ? (
          <NotificationsSkeleton />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell className="size-6" />}
            title={filter === "unread" ? "No unread notifications" : "Nothing here yet"}
            body="Updates about your jobs, rounds and offers appear here."
          />
        ) : (
          <div className="divide-y divide-hairline">
            {items.map((n) => (
              <div key={n.id} className="py-1 first:pt-0 last:pb-0">
                <NotificationItem n={n} onOpen={open} />
              </div>
            ))}
          </div>
        )}
      </Card>
      {query.hasNextPage && (
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            Show older
          </Button>
        </div>
      )}
    </div>
  );
}

/** The list in outline: each row's icon square, title, a line of body, the time and the unread lane. */
function NotificationsSkeleton() {
  const rows = [
    ["w-3/5", "w-[85%]", true],
    ["w-2/3", "w-3/4", true],
    ["w-1/2", "w-[90%]", false],
    ["w-[70%]", "w-2/3", false],
    ["w-[55%]", "w-4/5", false],
    ["w-3/5", "w-[70%]", false],
  ];
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-hairline">
      {rows.map(([title, body, unread], i) => (
        <div key={i} className="py-1 first:pt-0 last:pb-0">
          <div className="flex items-start gap-3 rounded-2xl px-3 py-3">
            <Skeleton className="size-9 shrink-0 !rounded-[11px]" />
            <div className="min-w-0 flex-1 pt-[3px]">
              <Skeleton className={`h-3.5 ${title} !rounded-full`} />
              <Skeleton className={`mt-[9px] h-3 ${body} !rounded-full`} />
              <Skeleton className="mt-[9px] h-2.5 w-16 !rounded-full" />
            </div>
            <span className={`mt-2 size-2 shrink-0 rounded-full ${unread ? "bg-fill-2" : ""}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
