import clsx from "clsx";
import { useLocation, useMatches } from "react-router";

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

/**
 * The placeholder the router registered for the page being opened, or the generic one. Routes put their skeleton
 * in `handle.skeleton`, so a shell that loads before its page (the signed-in window, the job pages) still shows
 * the right shape instead of a guess.
 */
export function RouteSkeleton() {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i--) {
    const Shape = matches[i].handle?.skeleton;
    if (Shape) return <Shape />;
  }
  return <PageSkeleton />;
}

/* How many links each role's sidebar holds: the role isn't known yet, but the address says which app this is. */
function navCount(pathname) {
  if (pathname.startsWith("/admin")) return 5;
  if (pathname.startsWith("/hr")) return 7;
  return 6;
}
const NAV_WIDTHS = [22, 18, 26, 16, 20, 24, 18];

/** The whole signed-in window before we know who you are: the glass sidebar, the top bar and the page's shape. */
export function ShellSkeleton() {
  const { pathname } = useLocation();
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
        <div className="flex flex-col gap-0.5">
          {NAV_WIDTHS.slice(0, navCount(pathname)).map((w, i) => (
            <div key={i} className="flex h-10 items-center gap-3 px-3">
              <Skeleton className="size-[18px] !rounded-md" />
              <Skeleton className="h-3.5 !rounded-full" style={{ width: `${w * 4}px` }} />
            </div>
          ))}
        </div>
      </aside>
      <header aria-hidden className="flex h-16 items-center gap-3 px-4 sm:px-8">
        <Skeleton className="size-10 !rounded-full lg:hidden" />
        <div className="flex items-center gap-2 lg:hidden">
          <Skeleton className="size-8 !rounded-[10px]" />
          <Skeleton className="h-3.5 w-20 !rounded-full" />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <SkeletonCircle size={40} />
          <SkeletonCircle size={40} />
          <div className="flex items-center gap-2 p-1 sm:pr-3">
            <SkeletonCircle size={32} />
            <div className="hidden space-y-1.5 sm:block">
              <Skeleton className="h-3 w-14 !rounded-full" />
              <Skeleton className="h-2.5 w-16 !rounded-full" />
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-3 pb-12 sm:px-8 sm:pt-5 sm:pb-16">
        <RouteSkeleton />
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

/* AuthCard's logo is an inline link, so it carries a line box under it: draw it the same way to land on its row. */
function AuthLogoSkeleton() {
  return (
    <div>
      <span className="inline-flex">
        <Skeleton className="size-[72px] !rounded-[20px]" />
      </span>
    </div>
  );
}

/* A text field's outline rises 6px above its box to make room for the floated label; so does this one. */
function InputBoxSkeleton() {
  return (
    <div className="relative h-14">
      <Skeleton className="absolute inset-x-0 -top-[6px] bottom-0 !rounded-field" />
    </div>
  );
}

/* What each account screen holds under its title, so the placeholder has the same fields, buttons and links. */
const AUTH_SHAPES = {
  login: { fields: 2, gap: "space-y-3.5", buttonGap: "mt-[38px]", links: 2 },
  register: { roles: 2, buttonGap: "mt-8", links: 1 },
  forgot: { subtitle: true, fields: 1, gap: "space-y-5", buttonGap: "mt-5", links: 1 },
  reset: { fields: 2, gap: "space-y-4", buttonGap: "mt-4", links: 0 },
};

/**
 * An account screen before its page arrives, laid out exactly like AuthCard: the theme switch in the corner, the
 * 72px icon near the top, the title and the fields straight on the page, then the links under them.
 */
export function AuthSkeleton({ variant = "login" }) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  if (variant === "register") {
    // The sign-up page opens on the details form when an invitation or a role came with the link.
    const invite = params.has("invite");
    const role = params.get("role");
    if (invite || role === "hr" || role === "candidate") {
      return <SignUpFormSkeleton invite={invite} company={!invite && role === "hr"} />;
    }
  }
  const shape = AUTH_SHAPES[variant] ?? AUTH_SHAPES.login;
  return (
    <div role="status" aria-label="Loading" className="relative flex min-h-dvh flex-col items-center px-5 pt-[9vh] pb-12">
      <Skeleton className="absolute top-4 right-4 size-10 !rounded-full sm:top-6 sm:right-6" />
      <AuthLogoSkeleton />
      <div aria-hidden className="mt-10 w-full max-w-[380px]">
        {variant === "verify" ? (
          <>
            <Skeleton className="mx-auto h-[37px] w-64 max-w-full !rounded-xl" />
            <div className="mt-9 space-y-6">
              <Skeleton className="mx-auto size-16 !rounded-full" />
              <Skeleton className="h-12 !rounded-full" />
            </div>
          </>
        ) : (
          <>
            <Skeleton className="mx-auto h-[37px] w-52 !rounded-xl" />
            {shape.subtitle && (
              <div className="mt-3 flex h-[22px] items-center justify-center">
                <Skeleton className="h-4 w-44 !rounded-full" />
              </div>
            )}
            <div className="mt-9">
              {shape.roles ? (
                <div className="space-y-3">
                  {Array.from({ length: shape.roles }, (_, i) => (
                    <div key={i} className="flex items-center gap-4 rounded-2xl border border-hairline p-4">
                      <Skeleton className="size-11 !rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-28 !rounded-full" />
                        <Skeleton className={clsx("h-3 !rounded-full", i ? "w-44" : "w-52", "max-w-full")} />
                      </div>
                      <Skeleton className="size-6 !rounded-full" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className={shape.gap}>
                  {Array.from({ length: shape.fields }, (_, i) => (
                    <div key={i}>
                      <InputBoxSkeleton />
                    </div>
                  ))}
                </div>
              )}
              <Skeleton className={clsx("h-12 !rounded-full", shape.buttonGap)} />
            </div>
            {shape.links > 0 && (
              <div className="mt-8 flex flex-col items-center gap-3">
                {Array.from({ length: shape.links }, (_, i) => (
                  <div key={i} className="flex h-[21px] items-center">
                    <Skeleton className={clsx("h-3.5 !rounded-full", i ? "w-32" : "w-36")} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* A field, and its hint line when it has one. (The password meter stays empty until something is typed.) */
function FieldSkeleton({ hint }) {
  return (
    <div>
      <InputBoxSkeleton />
      {hint && (
        <div className="mt-1.5 flex h-4 items-center px-4">
          <Skeleton className="h-3 w-4/5 !rounded-full" />
        </div>
      )}
    </div>
  );
}

/** The sign-up details form: about you, the company for a new hiring team, consent, then the buttons. */
function SignUpFormSkeleton({ invite, company }) {
  const section = (
    <div className="flex h-7 items-end pb-1">
      <Skeleton className="h-3 w-24 !rounded-full" />
    </div>
  );
  return (
    <div role="status" aria-label="Loading" className="relative flex min-h-dvh flex-col items-center px-5 pt-[9vh] pb-12">
      <Skeleton className="absolute top-4 right-4 size-10 !rounded-full sm:top-6 sm:right-6" />
      <AuthLogoSkeleton />
      <div aria-hidden className={clsx("mt-10 w-full", company ? "max-w-[620px]" : "max-w-[380px]")}>
        <Skeleton className="mx-auto h-[37px] w-56 !rounded-xl" />
        <div className="mt-9 space-y-4">
          {section}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldSkeleton />
            <FieldSkeleton />
          </div>
          <FieldSkeleton hint={invite || company} />
          <FieldSkeleton />
          <FieldSkeleton />
          <FieldSkeleton />
          {company && (
            <>
              {section}
              <FieldSkeleton />
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldSkeleton />
                <FieldSkeleton />
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
              <FieldSkeleton hint />
            </>
          )}
        </div>
        {/* The consent line: two lines of 12px text in the narrow form, one in the wide one. */}
        <div className="mt-6">
          <div className="flex h-5 items-center">
            <Skeleton className={clsx("h-3 !rounded-full", company ? "w-4/5" : "w-full")} />
          </div>
          {!company && (
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-2/5 !rounded-full" />
            </div>
          )}
        </div>
        <div className="mt-6 flex gap-3">
          {!invite && <Skeleton className="h-12 w-[104px] !rounded-full" />}
          <Skeleton className="h-12 flex-1 !rounded-full" />
        </div>
        <div className="mt-8 flex h-[21px] items-center justify-center">
          <Skeleton className="h-3.5 w-52 !rounded-full" />
        </div>
      </div>
    </div>
  );
}
