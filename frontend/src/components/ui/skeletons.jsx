import clsx from "clsx";

import { Skeleton } from "./misc";

/*
 * Placeholders in the shape of what's about to arrive. Every loading state in SkillHire is one of these, never a
 * spinner: the layout is already in place, so nothing jumps when the content lands.
 */

/** Lines of text: full widths, then a shorter last line, the way paragraphs end. */
export function SkeletonText({ lines = 2, className, lineClassName = "h-3.5", last = "w-3/5" }) {
  return (
    <div aria-hidden className={clsx("space-y-2.5", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={clsx(lineClassName, "!rounded-full", i === lines - 1 && lines > 1 ? last : "w-full")} />
      ))}
    </div>
  );
}

/** A round placeholder, for avatars and icon tiles. */
export function SkeletonCircle({ size = 40, className }) {
  return <Skeleton className={clsx("shrink-0 !rounded-full", className)} style={{ width: size, height: size }} />;
}

/** An avatar beside a name and a line under it: people, list rows, feed items. */
export function SkeletonRow({ avatar = 36, className, wide = "w-40", narrow = "w-24", trailing }) {
  return (
    <div aria-hidden className={clsx("flex items-center gap-3", className)}>
      {avatar ? <SkeletonCircle size={avatar} /> : null}
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className={clsx("h-3.5 max-w-full !rounded-full", wide)} />
        <Skeleton className={clsx("h-3 max-w-full !rounded-full", narrow)} />
      </div>
      {trailing}
    </div>
  );
}

/** The heading every page opens with, sized like PageHeader's. */
export function SkeletonHeader({ eyebrow = false, subtitle = true, actions = 0, className }) {
  return (
    <div aria-hidden className={clsx("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0 flex-1">
        {eyebrow && <Skeleton className="mb-3 h-3.5 w-28 !rounded-full" />}
        <Skeleton className="h-9 w-[min(22rem,80%)] !rounded-xl" />
        {subtitle && <Skeleton className="mt-3.5 h-4 w-[min(30rem,90%)] !rounded-full" />}
      </div>
      {actions > 0 && (
        <div className="flex gap-2">
          {Array.from({ length: actions }, (_, i) => (
            <Skeleton key={i} className="h-10 w-28 !rounded-full" />
          ))}
        </div>
      )}
    </div>
  );
}

/** A card holding a title and a few rows, for when a page's exact shape isn't known yet. */
export function SkeletonCard({ rows = 3, className }) {
  return (
    <div aria-hidden className={clsx("card space-y-5 p-6", className)}>
      <Skeleton className="h-5 w-36 !rounded-full" />
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} wide={i % 2 ? "w-48" : "w-36"} narrow={i % 2 ? "w-28" : "w-40"} />
      ))}
    </div>
  );
}

/**
 * Any page while its code is still on the way: a heading and two columns of cards, which is the shape most
 * SkillHire pages share.
 */
export function PageSkeleton({ className }) {
  return (
    <div role="status" aria-label="Loading" className={className}>
      <SkeletonHeader />
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <SkeletonCard rows={4} />
          <SkeletonCard rows={2} />
        </div>
        <SkeletonCard rows={3} />
      </div>
    </div>
  );
}

/** The whole signed-in window before we know who you are: the glass sidebar, the top bar and a page. */
export function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="min-h-dvh lg:pl-[16.5rem]">
      <div aria-hidden className="ambient pointer-events-none fixed inset-0 -z-10" />
      <aside
        aria-hidden
        className="glass-panel fixed top-3 bottom-3 left-3 z-30 hidden w-60 flex-col rounded-[28px] px-3 py-5 lg:flex"
      >
        <div className="mb-9 ml-2 flex items-center gap-2.5">
          <Skeleton className="size-10 !rounded-[12px]" />
          <Skeleton className="h-4 w-24 !rounded-full" />
        </div>
        <div className="space-y-1">
          {[24, 16, 28, 26, 18, 14, 22].map((w, i) => (
            <div key={i} className="flex h-9 items-center gap-3 px-3">
              <Skeleton className="size-[18px] !rounded-md" />
              <Skeleton className="h-3.5 !rounded-full" style={{ width: `${w * 4}px` }} />
            </div>
          ))}
        </div>
      </aside>
      <header aria-hidden className="flex h-16 items-center gap-3 px-4 sm:px-8">
        <Skeleton className="size-10 !rounded-full lg:hidden" />
        <div className="ml-auto flex items-center gap-2">
          <SkeletonCircle size={36} />
          <SkeletonCircle size={36} />
          <SkeletonCircle size={36} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-3 pb-12 sm:px-8 sm:pt-5 sm:pb-16">
        <PageSkeleton />
      </main>
    </div>
  );
}

/** A code editor warming up: a gutter and lines of differing lengths, indented like real code. */
export function EditorSkeleton({ lines = 9, className }) {
  const shape = [
    [0, 46],
    [1, 62],
    [2, 38],
    [2, 54],
    [1, 20],
    [0, 0],
    [0, 34],
    [1, 58],
    [1, 12],
    [0, 8],
  ];
  return (
    <div role="status" aria-label="Loading editor" className={clsx("space-y-[9px] px-4 py-4", className)}>
      {Array.from({ length: lines }, (_, i) => {
        const [indent, width] = shape[i % shape.length];
        return (
          <div key={i} className="flex h-3 items-center gap-4">
            <Skeleton className="h-2.5 w-4 shrink-0 !rounded-full opacity-60" />
            {width > 0 && (
              <Skeleton className="h-2.5 !rounded-full" style={{ marginLeft: indent * 20, width: `${width}%` }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The sign-in and sign-up card before its page arrives. */
export function AuthSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center px-5 py-12">
      <div className="w-full max-w-[420px]">
        <Skeleton className="mx-auto size-14 !rounded-[16px]" />
        <Skeleton className="mx-auto mt-7 h-8 w-56 !rounded-xl" />
        <Skeleton className="mx-auto mt-3 h-4 w-72 max-w-full !rounded-full" />
        <div className="card mt-8 space-y-4 p-6">
          <Skeleton className="h-14 !rounded-[14px]" />
          <Skeleton className="h-14 !rounded-[14px]" />
          <Skeleton className="mt-2 h-12 !rounded-full" />
        </div>
      </div>
    </div>
  );
}
