import clsx from "clsx";

import { Skeleton } from "@/components/ui";

/* How many candidates each column of the landing page's hiring board holds, and which columns show at each width. */
const BOARD = [2, 2, 2, 1, 1];

/** One candidate card on the preview board: an avatar and a name, a score chip, a note under them. */
function BoardCardSkeleton({ index }) {
  return (
    <div className="rounded-2xl bg-surface p-3 shadow-[0_0_0_0.5px_rgb(0_0_0/0.06)] dark:bg-elevated dark:shadow-[0_0_0_0.5px_var(--hairline)]">
      <div className="flex items-center gap-2">
        <Skeleton className="size-[26px] shrink-0 !rounded-full" />
        <Skeleton className={clsx("h-3 !rounded-full", index % 2 ? "w-14" : "w-16")} />
        <Skeleton className="ml-auto h-[18px] w-9 !rounded-full" />
      </div>
      <Skeleton className={clsx("mt-2.5 h-2.5 !rounded-full", index % 2 ? "w-20" : "w-24")} />
    </div>
  );
}

/**
 * The landing page while its code arrives: the centred two-line headline, the two lines under it, the two buttons
 * and the framed hiring board below, at the sizes Hero draws them. Bars are sized in ems, so they scale with the
 * headline's fluid type exactly as the words do.
 */
export function LandingSkeleton() {
  return (
    <section role="status" aria-label="Loading" className="relative overflow-hidden pt-10 pb-24 sm:pt-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(60%_50%_at_50%_0%,rgb(94_92_230/0.12),transparent_70%)]"
      />
      <div aria-hidden className="relative mx-auto flex max-w-[1200px] flex-col items-center px-5">
        <div className="text-hero flex w-full flex-col items-center">
          <div className="flex h-[0.98em] items-center">
            <Skeleton className="h-[0.78em] w-[4.92em] max-w-[88vw] !rounded-[0.2em]" />
          </div>
          <div className="flex h-[0.98em] items-center">
            <Skeleton className="h-[0.78em] w-[4.65em] max-w-[84vw] !rounded-[0.2em]" />
          </div>
        </div>
        <div className="mt-7 flex w-full flex-col items-center text-[19px] sm:text-[21px]">
          <div className="flex h-[1.5em] w-full items-center justify-center">
            <Skeleton className="h-[0.8em] w-[21.7em] max-w-full !rounded-full" />
          </div>
          <div className="flex h-[1.5em] items-center">
            <Skeleton className="h-[0.8em] w-[12.9em] !rounded-full max-sm:w-[17em] max-sm:max-w-full" />
          </div>
        </div>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Skeleton className="h-12 w-[169px] !rounded-full" />
          <Skeleton className="h-12 w-[133px] !rounded-full" />
        </div>
      </div>

      <div aria-hidden className="relative mt-16 px-5 sm:mt-20">
        <div className="mx-auto max-w-[1120px] rounded-[34px] bg-fill p-3 sm:p-5">
          <div className="overflow-hidden rounded-[24px] bg-canvas shadow-[0_0_0_0.5px_var(--hairline)]">
            <div className="flex h-10 items-center gap-2 border-b border-hairline bg-surface/80 px-4">
              <Skeleton className="size-3 !rounded-full" />
              <Skeleton className="size-3 !rounded-full" />
              <Skeleton className="size-3 !rounded-full" />
              <Skeleton className="mx-auto hidden h-[22px] w-64 !rounded-full sm:block" />
            </div>
            <div className="flex items-end justify-between gap-4 px-5 pt-5 sm:px-7">
              <div>
                <div className="flex h-4 items-center">
                  <Skeleton className="h-3 w-40 !rounded-full" />
                </div>
                <div className="flex h-[30px] items-center sm:h-9">
                  <Skeleton className="h-6 w-52 !rounded-lg sm:h-7" />
                </div>
              </div>
              <div className="hidden items-center gap-2 sm:flex">
                <Skeleton className="h-[22px] w-14 !rounded-full" />
                <Skeleton className="h-[22px] w-24 !rounded-full" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 overflow-hidden px-5 pt-5 pb-7 [mask-image:linear-gradient(to_bottom,black_70%,transparent)] sm:grid-cols-3 sm:px-7 lg:grid-cols-5">
              {BOARD.map((cards, ci) => (
                <div
                  key={ci}
                  className={clsx(
                    "min-w-0 rounded-[18px] bg-fill/60 p-1.5",
                    ci > 1 && "hidden sm:block",
                    ci > 2 && "sm:hidden lg:block",
                  )}
                >
                  <div className="mb-1.5 flex h-7 items-center gap-2 px-1.5">
                    <Skeleton className="size-2 !rounded-full" />
                    <Skeleton className="h-3 w-16 !rounded-full" />
                    <Skeleton className="ml-auto h-5 w-5 !rounded-full" />
                  </div>
                  <div className="space-y-1.5">
                    {Array.from({ length: cards }, (_, i) => (
                      <BoardCardSkeleton key={i} index={ci + i} />
                    ))}
                    <div className="h-12 rounded-[14px] border border-dashed border-hairline" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The 404 page's centred column: the icon tile, the label, the title, a line of text and two buttons. */
export function NotFoundSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-5 py-24"
    >
      <Skeleton className="size-16 !rounded-2xl" />
      <Skeleton className="mt-8 h-3 w-10 !rounded-full" />
      <Skeleton className="mt-3 h-9 w-[min(24rem,90%)] !rounded-xl" />
      <Skeleton className="mt-4 h-4 w-[min(28rem,95%)] !rounded-full" />
      <Skeleton className="mt-2.5 h-4 w-[min(18rem,70%)] !rounded-full" />
      <div className="mt-8 flex gap-3">
        <Skeleton className="h-10 w-24 !rounded-full" />
        <Skeleton className="h-10 w-32 !rounded-full" />
      </div>
    </div>
  );
}
