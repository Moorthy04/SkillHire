import clsx from "clsx";

import { Card, CardHeader, PageHeader, Segmented, Skeleton, SkeletonCircle } from "@/components/ui";

const noop = () => {};

/** A page subtitle still waiting for its numbers, on the subtitle's own line. */
export function SubtitleSkeleton({ w }) {
  return <span aria-hidden className={clsx("skeleton inline-block h-4 max-w-full align-middle !rounded-full", w)} />;
}

/* ------------------------------------------------------------------ notifications */

/** "Mark all read" before we know whether anything is unread. */
export function MarkAllSkeleton() {
  return <Skeleton className="h-8 w-[132px] !rounded-full" />;
}

/* Each row's title and body widths, and whether it's unread. */
const NOTICE_ROWS = [
  ["w-3/5", "w-[85%]", true],
  ["w-2/3", "w-3/4", true],
  ["w-1/2", "w-[90%]", false],
  ["w-[70%]", "w-2/3", false],
  ["w-[55%]", "w-4/5", false],
  ["w-3/5", "w-[70%]", false],
  ["w-2/3", "w-3/4", false],
];

/** The list in outline, line for line like NotificationItem: icon square, title, body, time and the unread dot. */
export function NotificationRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-hairline">
      {NOTICE_ROWS.map(([title, body, unread], i) => (
        <div key={i} className="py-1 first:pt-0 last:pb-0">
          <div className="flex items-start gap-3 rounded-2xl px-3 py-3">
            <Skeleton className="size-9 shrink-0 !rounded-[11px]" />
            <div className="min-w-0 flex-1">
              <div className="flex h-5 items-center">
                <Skeleton className={clsx("h-3.5 !rounded-full", title)} />
              </div>
              <div className="mt-0.5 flex h-[18px] items-center">
                <Skeleton className={clsx("h-3 !rounded-full", body)} />
              </div>
              <div className="mt-1 flex h-[1.47em] items-center text-[12px]">
                <Skeleton className="h-2.5 w-16 !rounded-full" />
              </div>
            </div>
            <span className={clsx("mt-2 size-2 shrink-0 rounded-full", unread && "bg-fill-2")} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationsSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" subtitle={<SubtitleSkeleton w="w-40" />} actions={<MarkAllSkeleton />} />
      <div inert aria-hidden>
        <Segmented
          loading
          className="mb-4"
          value="all"
          onChange={noop}
          options={[
            { value: "all", label: "All" },
            { value: "unread", label: "Unread", count: undefined },
          ]}
        />
      </div>
      <Card className="p-2">
        <NotificationRowsSkeleton />
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ account */

/** An outlined field, optionally with its hint line under it. */
function FieldSkeleton({ hint }) {
  return (
    <div>
      <Skeleton className="h-14 !rounded-field" />
      {hint && (
        <div className="mt-1.5 flex h-4 items-center px-4">
          <Skeleton className="h-3 w-4/5 !rounded-full" />
        </div>
      )}
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-3xl">
      <PageHeader title="Account" />
      <div aria-hidden className="space-y-6">
        <Card>
          <CardHeader title="Personal details" subtitle="How you appear to others on SkillHire." />
          <div className="space-y-4 px-6 pb-6">
            <div className="flex items-center gap-5 pb-2">
              <SkeletonCircle size={72} />
              <div>
                <div className="flex h-[1.47em] items-center text-[17px]">
                  <Skeleton className="h-4 w-40 !rounded-full" />
                </div>
                <div className="flex h-[1.47em] items-center text-[13px]">
                  <Skeleton className="h-3 w-36 !rounded-full" />
                </div>
                <div className="mt-1 flex h-[1.47em] items-center text-[13px]">
                  <Skeleton className="h-3 w-24 !rounded-full" />
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
            <FieldSkeleton hint />
            <FieldSkeleton />
            <div className="flex justify-end pt-2">
              <Skeleton className="h-10 w-[136px] !rounded-full" />
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Password" subtitle="Use a long password you don't use anywhere else." />
          <div className="space-y-4 px-6 pb-6">
            <FieldSkeleton />
            <FieldSkeleton />
            <FieldSkeleton />
            <div className="flex justify-end pt-2">
              <Skeleton className="h-10 w-[156px] !rounded-full" />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
