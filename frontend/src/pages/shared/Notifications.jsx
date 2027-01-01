import { useInfiniteQuery } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { useTitle } from "@/components/domain";
import { NotificationItem, useMarkRead, useUnreadCount } from "@/components/layout/Notifications";
import { Button, Card, EmptyState, PageHeader, Scribble, Segmented } from "@/components/ui";
import { api, qs } from "@/lib/api";
import { MarkAllSkeleton, NotificationRowsSkeleton, SubtitleSkeleton } from "@/skeletons/shared";

export default function SharedNotifications() {
  useTitle("Notifications");
  const [filter, setFilter] = useState("all");
  const navigate = useNavigate();
  const markRead = useMarkRead();
  const { data: unread = 0, isPending: counting } = useUnreadCount();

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
          // Until the count is known, "caught up" might not be true.
          counting ? (
            <SubtitleSkeleton w="w-40" />
          ) : unread ? (
            `${unread} unread`
          ) : (
            <>
              You're all <Scribble>caught up</Scribble>.
            </>
          )
        }
        actions={
          counting ? (
            <MarkAllSkeleton />
          ) : (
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
          )
        }
      />
      <Segmented
        loading={counting}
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
          <NotificationRowsSkeleton />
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
