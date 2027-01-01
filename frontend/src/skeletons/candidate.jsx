import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  MapPin,
  Mic,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Timer,
  Video,
  Wallet,
} from "lucide-react";
import { Link, useParams } from "react-router";

import { ACTIVE } from "@/components/candidate/shared";
import { ApplicationCardOutline, HeroOutline, JobCardOutline, Line } from "@/components/candidate/outlines";
import { FocusHeader } from "@/components/layout/FocusHeader";
import { Masthead, SectionHeading, TextLink } from "@/components/layout/Masthead";
import {
  buttonClass,
  Card,
  Checkbox,
  Input,
  PageHeader,
  Segmented,
  Shelf,
  Skeleton,
  SkeletonCircle,
  Textarea,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";

/*
 * Every candidate page's placeholder, drawn in the page's own wrappers. The router shows them while a page's code
 * loads, and the pages show the same ones while their data loads, so a wait is one shape from start to finish.
 * Where an earlier screen already fetched something (the applications list, a job, an offer), the placeholder
 * reads it from the cache to draw the variant that's about to arrive.
 */

/** A title-1 line standing in for a heading whose words aren't known yet. */
function TitleLine({ className }) {
  return (
    <div className="text-title-1 flex h-[1.1em] items-center">
      <Skeleton className={clsx("h-[0.72em] max-w-full !rounded-xl", className)} />
    </div>
  );
}

/** The back link every detail page opens with: real, since its target is always known. */
function BackLink({ to, children, quiet }) {
  return (
    <Link
      to={to}
      className={clsx(
        "mb-6 inline-flex items-center gap-1.5",
        quiet
          ? "text-[14px] font-medium text-ink-2 transition-colors hover:text-ink"
          : "text-[15px] text-accent hover:underline",
      )}
    >
      <ArrowLeft className="size-4" />
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ home */

const HOME_SHAPE = "skillhire:home-shape";

/** Home keeps what it last showed (the up-next hero, how many cards), so the next wait draws the same page. */
export function rememberHomeShape(shape) {
  try {
    localStorage.setItem(HOME_SHAPE, JSON.stringify(shape));
  } catch {
    // Private windows can refuse storage; the placeholder just falls back to its defaults.
  }
}

function savedHomeShape() {
  try {
    return JSON.parse(localStorage.getItem(HOME_SHAPE) ?? "null");
  } catch {
    return null;
  }
}

/**
 * What Home is about to show. The applications list, once cached, settles the card count; the rest comes from the
 * last visit. A first visit draws two cards and no hero, since most days there's nothing urgent to do.
 */
export function useHomeShape() {
  const list = useQueryClient().getQueryData(["candidate", "applications"]);
  const saved = savedHomeShape();
  if (list) {
    const active = list.results.filter((a) => ACTIVE.includes(a.status)).length;
    return { hero: active > 0 && !!saved?.hero, cards: Math.min(active, 6), any: list.results.length > 0 };
  }
  return { hero: !!saved?.hero, cards: saved?.cards ?? 2, any: saved?.any ?? true };
}

/** The masthead's links; the profile one waits for the user, since it shows their completion. */
export function homeLinks(user) {
  const completion = user?.profile_completion ?? 0;
  return [
    { to: "/jobs", label: "Find jobs" },
    { to: "/profile", label: user ? (completion < 100 ? `Finish your profile · ${completion}%` : "Your profile") : null },
  ];
}

/** "Your applications." with its cards on the way, or the empty card when there's nothing in progress. */
export function HomeApplicationsOutline({ cards, link }) {
  return (
    <section>
      <SectionHeading
        lead="Your applications."
        rest="Every step, as it happens."
        action={link && <TextLink to="/applications">All applications</TextLink>}
      />
      <div className="mt-6 space-y-4">
        {cards > 0 ? (
          Array.from({ length: cards }, (_, i) => <ApplicationCardOutline key={i} index={i} />)
        ) : (
          <Card className="flex flex-wrap items-center gap-5 p-7">
            <Skeleton className="size-12 shrink-0 !rounded-[14px]" />
            <div className="min-w-0 flex-1">
              <Line box="h-6" bar="h-4" className="w-44" />
              <Line box="mt-0.5 h-[22px]" bar="h-3" className="w-[min(22rem,100%)]" />
            </div>
            <Skeleton className="h-10 w-[120px] !rounded-full" />
          </Card>
        )}
      </div>
    </section>
  );
}

/** The open-roles shelf with four cards on the way. */
export function OpenRolesOutline() {
  return (
    <Shelf
      label="Open roles"
      heading={
        <>
          <span>Open roles.</span> <span className="tone-2">Still taking applications.</span>
        </>
      }
      action={<TextLink to="/jobs">Browse all</TextLink>}
    >
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex w-[300px] shrink-0 sm:w-[340px]">
          <JobCardOutline index={i} className="w-full" />
        </div>
      ))}
    </Shelf>
  );
}

export function HomeSkeleton() {
  const { user } = useAuth();
  const shape = useHomeShape();
  return (
    <div role="status" aria-label="Loading" className="space-y-16 pt-2 sm:space-y-20">
      <Masthead name={user?.first_name} loading links={homeLinks(user)} />
      {shape.hero && <HeroOutline />}
      <HomeApplicationsOutline cards={shape.cards} link={shape.any} />
      <OpenRolesOutline />
    </div>
  );
}

/* ------------------------------------------------------------------ apply */

/**
 * The application form before the job loads. The fixed parts (card headings, the GitHub and cover-note fields,
 * the buttons) are real; the job and the company's questions shimmer. A job opened a moment ago is in the cache,
 * so its questions card and rounds note show only when it has them.
 */
export function ApplySkeleton() {
  const { slug = "" } = useParams();
  const job = useQueryClient().getQueryData(["jobs", "detail", slug]);
  const fields = job ? job.form_fields.length : 2;
  const rounds = job ? job.rounds.length > 0 : true;
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-3xl">
      <div className="mb-6 flex h-[22px] items-center gap-1.5 text-accent">
        <ArrowLeft className="size-4" />
        <Skeleton className="h-[11px] w-40 !rounded-full" />
      </div>
      <div className="mb-8 flex items-center gap-4">
        <Skeleton className="size-14 shrink-0 !rounded-[22%]" />
        <div className="min-w-0 flex-1">
          <Line box="h-[22px]" bar="h-[11px]" className="w-36" />
          <TitleLine className="w-[min(20rem,100%)]" />
          <Line box="mt-1 h-[21px]" bar="h-2.5" className="w-[min(16rem,100%)]" />
        </div>
      </div>

      <div className="space-y-6">
        <Card className="p-6 sm:p-8">
          <h2 className="text-title-3">Your profile</h2>
          <Line box="mt-0.5 h-[21px]" bar="h-2.5" className="w-[min(19rem,100%)]" />
          <div className="mt-5 flex items-center gap-4 rounded-2xl bg-fill p-4">
            <span className="grid size-11 place-items-center rounded-xl bg-surface text-accent">
              <FileText className="size-5" />
            </span>
            <ApplyProfileLines />
            <span className="text-[14px] font-medium text-accent">Edit</span>
          </div>
          <Input
            containerClassName="mt-5"
            label="GitHub profile"
            type="url"
            value=""
            readOnly
            tabIndex={-1}
            hint="Optional, but recruiters love seeing your code."
          />
        </Card>

        {fields > 0 && (
          <Card className="p-6 sm:p-8">
            <Line box="h-6" bar="h-[14px]" className="w-[min(17rem,100%)]" />
            <div className="mt-5 space-y-5">
              {Array.from({ length: fields }, (_, i) => (
                <Skeleton key={i} className="h-14 !rounded-field" />
              ))}
            </div>
          </Card>
        )}

        <Card className="p-6 sm:p-8">
          <h2 className="text-title-3">Cover note</h2>
          <Textarea
            containerClassName="mt-5"
            label="Why you're a great fit (optional)"
            value=""
            readOnly
            tabIndex={-1}
          />
        </Card>

        {rounds && <Line box="h-[21px] px-1" bar="h-2.5" className="w-[min(36rem,100%)]" />}

        <div aria-hidden className="pointer-events-none flex justify-end gap-2">
          <span className={buttonClass("secondary", "md")}>Cancel</span>
          <span className={buttonClass("primary", "lg", "opacity-40")}>Submit application</span>
        </div>
      </div>
    </div>
  );
}

/** Your name and headline in the profile row, while the profile loads. */
export function ApplyProfileLines() {
  return (
    <div className="min-w-0 flex-1">
      <Line box="h-[22px]" bar="h-[11px]" className="w-32" />
      <Line box="h-[19px]" bar="h-[9px]" className="w-48" />
    </div>
  );
}

/* ------------------------------------------------------------------ applications */

/** Application rows in outline: logo, title, company line, status badge, the four-stage rail and the chevron. */
export function ApplicationRows() {
  const rows = [
    ["w-1/2", "w-2/3", "w-20", "w-32"],
    ["w-2/5", "w-3/5", "w-24", null],
    ["w-3/5", "w-1/2", "w-20", "w-28"],
  ];
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {rows.map(([title, meta, badge, round], i) => (
        <div key={i} className="card grid gap-5 p-5 sm:grid-cols-[1fr_240px_auto] sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
            <div className="min-w-0 flex-1">
              <Line box="h-5" bar="h-3.5" className={title} />
              <Line box="h-[18px]" bar="h-3" className={meta} />
              <div className="mt-2 flex items-center gap-2">
                <Skeleton className={`h-6 ${badge} !rounded-full`} />
                {round && <Skeleton className={`h-3 ${round} !rounded-full`} />}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((s) => (
              <div key={s} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="h-1 rounded-full bg-fill-2" />
                <span className="flex h-[15px] items-center">
                  <Skeleton className="h-2 w-10 !rounded-full" />
                </span>
              </div>
            ))}
          </div>
          <Skeleton className="hidden size-5 !rounded-md sm:block" />
        </div>
      ))}
    </div>
  );
}

const APPLICATION_TABS = [
  { value: "active", label: "Active", count: undefined },
  { value: "closed", label: "Closed", count: undefined },
];

export function ApplicationsSkeleton() {
  return (
    <div>
      <PageHeader
        title="Applications"
        actions={
          <div inert className="flex">
            <Segmented value="active" onChange={() => {}} options={APPLICATION_TABS} loading />
          </div>
        }
      />
      <ApplicationRows />
    </div>
  );
}

/* ------------------------------------------------------------------ application */

/* Statuses whose page opens the left column with a message banner. */
const WITH_MESSAGE = ["applied", "final_review", "selected", "on_hold", "not_qualified", "rejected", "hired", "withdrawn"];

/**
 * The application page before it loads. Everything fixed (the back link, headings, the tracker's first and last
 * steps, the role's labels) is real; only the application's own details shimmer. The applications list, when
 * cached, says the status, which decides the banner, the More button and the offer card. Without it, the page is
 * drawn as an application in its rounds (no banner, the More button): that's when people open it most, to take a test.
 */
export function ApplicationSkeleton() {
  const { id } = useParams();
  const list = useQueryClient().getQueryData(["candidate", "applications"]);
  const status = list?.results.find((a) => a.id === Number(id))?.status;
  const banner = status ? WITH_MESSAGE.includes(status) : false;
  const more = status ? ACTIVE.includes(status) && status !== "offered" : true;
  const offer = ["offered", "hired", "offer_declined"].includes(status);
  const steps = [{ title: "Applied" }, { bar: "w-20" }, { bar: "w-24" }, { title: "Decision" }, { title: "Offer" }];
  return (
    <div role="status" aria-label="Loading">
      <BackLink to="/applications">Applications</BackLink>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-5">
          <Skeleton className="size-16 shrink-0 !rounded-[22%]" />
          <div className="min-w-0 flex-1 basis-48">
            <Line box="h-7" bar="h-[17px]" className="w-[min(17rem,100%)]" />
            <Line box="mt-1 h-[22px]" bar="h-[11px]" className="w-[min(15rem,100%)]" />
            <Skeleton className="mt-3 h-6 w-[5.5rem] !rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <span aria-hidden className={buttonClass("secondary", "sm", "pointer-events-none")}>
              View job
            </span>
            {more && (
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2">
                <MoreHorizontal className="size-5" />
              </span>
            )}
          </div>
        </div>
        <ol className="mt-8 flex">
          {steps.map((step, i) => {
            const last = i === steps.length - 1;
            return (
              <li key={i} className={clsx("min-w-0", last ? "shrink-0 sm:flex-1" : "flex-1")}>
                <div className="flex items-center">
                  <Skeleton className="size-6 shrink-0 !rounded-full" />
                  {!last && <Skeleton className="mx-1.5 h-[3px] flex-1 !rounded-full" />}
                </div>
                <div className="pr-3 max-sm:hidden">
                  {step.title ? (
                    <p className="mt-3 line-clamp-2 text-[13px] leading-[1.3] font-semibold text-ink-3">{step.title}</p>
                  ) : (
                    <Line box="mt-3 h-[17px]" bar="h-[9px]" className={step.bar} />
                  )}
                  {i < 3 && <Line box="mt-0.5 h-[17px]" bar="h-2" className="w-12" />}
                </div>
              </li>
            );
          })}
        </ol>
        <Line box="mt-3.5 h-[21px] sm:hidden" bar="h-2.5" className="w-48" />
      </Card>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {banner && (
            <div className="flex items-start gap-3 rounded-2xl bg-fill px-5 py-4">
              <Skeleton className="mt-0.5 size-5 shrink-0 !rounded-full" />
              <div className="min-w-0 flex-1">
                <Line box="h-[22px]" bar="h-3" className="w-44" />
                <Line box="h-[21px]" bar="h-2.5" className="w-[min(26rem,100%)]" />
              </div>
            </div>
          )}
          {offer && (
            <div className="card flex items-center gap-4 p-5">
              <Skeleton className="size-12 shrink-0 !rounded-2xl" />
              <div className="min-w-0 flex-1">
                <Line box="h-[22px]" bar="h-3" className="w-36" />
                <Line box="h-[19px]" bar="h-[9px]" className="w-48" />
              </div>
              <span className="text-[15px] font-medium text-accent">Open</span>
            </div>
          )}
          <Card className="p-6 sm:p-8">
            <h2 className="text-title-3 mb-6">Selection process</h2>
            <ol className="relative">
              {[0, 1, 2].map((i) => (
                <li key={i} className="relative flex gap-5 pb-8 last:pb-0">
                  {i < 2 && (
                    <span aria-hidden className="absolute top-12 bottom-1 left-[21px] w-0.5 rounded-full bg-hairline" />
                  )}
                  <Skeleton className="size-11 shrink-0 !rounded-[28%]" />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Line box="h-6" bar="h-[11px]" className={i === 1 ? "w-36" : "w-28"} />
                      <Skeleton className="h-6 w-[4.5rem] !rounded-full" />
                    </div>
                    <Line box="mt-0.5 h-[19px]" bar="h-[9px]" className="w-32" />
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card className="p-6">
            <h3 className="text-headline">The role</h3>
            <dl className="mt-2 -mb-2.5 divide-y divide-hairline">
              {[
                ["Team", "w-24"],
                ["Where", "w-28"],
                ["Experience", "w-20"],
                ["Rounds", "w-5"],
              ].map(([label, w]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
                  <dt className="shrink-0 text-ink-2">{label}</dt>
                  <dd className="flex min-w-0 justify-end">
                    <Line box="h-[21px]" bar="h-2.5" className={w} />
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ saved */

/** Saved job cards on the way, in the page's grid. */
export function SavedGrid() {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <JobCardOutline key={i} index={i} />
      ))}
    </div>
  );
}

export function SavedSkeleton() {
  return (
    <div>
      <PageHeader title="Saved jobs" />
      <SavedGrid />
    </div>
  );
}

/* ------------------------------------------------------------------ offers */

/** Offer rows in outline: logo, role, the money-and-dates line, the status badge with its reply-by and the chevron. */
export function OfferRows() {
  const rows = [
    ["w-2/5", "w-3/4", "w-[132px]", true],
    ["w-1/3", "w-2/3", "w-20", false],
  ];
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {rows.map(([title, meta, badge, reply], i) => (
        <div key={i} className="card flex items-center gap-4 p-5">
          <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
          <div className="min-w-0 flex-1">
            <Line box="h-5" bar="h-3.5" className={title} />
            <Line box="h-[18px]" bar="h-3" className={meta} />
          </div>
          <div className="hidden flex-col items-end sm:flex">
            <Skeleton className={`h-6 ${badge} !rounded-full`} />
            {reply && <Skeleton className="mt-1.5 h-2.5 w-24 !rounded-full" />}
          </div>
          <Skeleton className="size-5 shrink-0 !rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function OffersSkeleton() {
  return (
    <div>
      <PageHeader title="Offers" />
      <OfferRows />
    </div>
  );
}

/* ------------------------------------------------------------------ offer */

/**
 * The offer before it loads. The fixed words (the back link, "Offer of employment", the terms' labels) are real;
 * the company, the letter and the figures shimmer. The offers list, when cached, says whether the offer is still
 * open: only an open one has the banner, the respond-by line and the buttons. Without it, the open offer is drawn,
 * since that's the one people come to read.
 */
export function OfferSkeleton() {
  const { id } = useParams();
  const list = useQueryClient().getQueryData(["candidate", "offers"]);
  const known = list?.find((o) => o.id === Number(id));
  const open = known ? known.status === "sent" : true;
  const terms = [
    [Wallet, "Annual CTC", "w-24"],
    [CalendarDays, "Joining date", "w-28"],
    (!known || known.location) && [MapPin, "Location", "w-20"],
    open && [Timer, "Respond by", "w-24"],
  ].filter(Boolean);
  return (
    <div role="status" aria-label="Loading">
      <BackLink to="/offers" quiet>
        Offers
      </BackLink>
      {open && (
        <header className="relative mb-8 overflow-hidden rounded-sheet bg-gradient-to-br from-[#e3f8ea] via-[#e8f1ff] to-[#f1e9ff] px-7 py-9 sm:px-10 dark:from-[#12301d] dark:via-[#16243a] dark:to-[#241c38]">
          <div className="text-[14px] font-semibold text-success">You've got an offer</div>
          <Line
            box="mt-2 h-[clamp(2.1rem,4.725vw,3.15rem)]"
            bar="h-[clamp(1.45rem,3.25vw,2.15rem)] !rounded-xl"
            className="w-[min(34rem,100%)]"
          />
          <Line box="mt-3 h-[25px]" bar="h-3" className="w-[min(24rem,100%)]" />
        </header>
      )}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="card !rounded-[6px] px-8 py-12 sm:px-14 sm:py-16">
          <div className="flex items-center justify-between gap-4 border-b border-hairline pb-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 shrink-0 !rounded-[22%]" />
              <Line box="h-7" bar="h-[14px]" className="w-32" />
            </div>
            <Line box="h-[18px]" bar="h-2" className="w-20" />
          </div>
          <h1 className="mt-8 text-[13px] font-semibold tracking-[0.08em] text-accent uppercase">Offer of employment</h1>
          <div className="mt-6 space-y-4">
            {[2, 4, 3, 1].map((lines, i) => (
              <div key={i}>
                {Array.from({ length: lines }, (_, j) => (
                  <Line
                    key={j}
                    box="h-[25.5px]"
                    bar="h-[11px]"
                    className={j === lines - 1 ? (i === 3 ? "w-40" : "w-3/5") : "w-full"}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <Skeleton className="h-6 w-20 !rounded-full" />
            <Line box="mt-4 h-6" bar="h-[14px]" className="w-48" />
            <Line box="h-[21px]" bar="h-2.5" className="w-28" />
            <dl className="mt-6 space-y-4 text-[14px] [&_svg]:size-4 [&_svg]:text-ink-3">
              {terms.map(([Icon, label, w]) => (
                <div key={label} className="flex items-center gap-3">
                  <Icon />
                  <div>
                    <dt className="text-ink-2">{label}</dt>
                    <dd>
                      <Line box="h-[21px]" bar="h-2.5" className={w} />
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
            {open && (
              <div aria-hidden className="pointer-events-none mt-6 grid gap-2 opacity-40">
                <span className={buttonClass("primary", "lg")}>Accept offer</span>
                <span className={buttonClass("secondary", "md")}>Decline</span>
              </div>
            )}
            {known?.status === "declined" && known.decline_reason && (
              <Skeleton className="mt-6 h-[44px] !rounded-xl" />
            )}
          </Card>
          {(!known || known.pdf) && (
            <div aria-hidden className="card flex items-center gap-3 p-4 text-[15px] font-medium">
              <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
                <Download className="size-5" />
              </span>
              Download PDF
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ profile */

/** A profile card with its heading, as ProfileSection draws it. */
function Section({ title, action, children }) {
  return (
    <section className="card p-6 sm:p-8">
      <div className="mb-5 flex min-h-8 items-center justify-between gap-4">
        <h2 className="text-title-3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The pencil beside a heading, drawn but not yet live. */
function StaticEdit({ className }) {
  return (
    <span aria-hidden className={clsx("-mr-1.5 grid size-8 shrink-0 place-items-center rounded-full text-ink-2", className)}>
      <Pencil className="size-4" />
    </span>
  );
}

/** An add button beside a heading, drawn but not yet live. */
function StaticAdd({ children }) {
  return (
    <span aria-hidden className={buttonClass("secondary", "sm", "pointer-events-none")}>
      <Plus className="size-3.5" />
      {children}
    </span>
  );
}

/** A small heading inside the identity card, as CardPart draws it. */
function PartHead({ title }) {
  return (
    <div className="flex h-8 items-center justify-between">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
      <StaticEdit />
    </div>
  );
}

/** The empty-section prompt, for sections that are usually still empty. */
function BlankOutline() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl bg-fill/60 px-5 py-4">
      <Line box="h-[22px] min-w-0 flex-1" bar="h-3" className="w-[min(24rem,90%)]" />
      <Line box="h-[22px]" bar="h-3" className="w-24" />
    </div>
  );
}

/** Roles, schools or achievements on the way: the logo, three lines and, for longer entries, a summary. */
function TimelineOutline({ count, summary, widths }) {
  return (
    <ol className="divide-y divide-hairline">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex gap-4 py-5 first:pt-0 last:pb-0">
          <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
          <div className="min-w-0 flex-1">
            <Line box="h-[21px]" bar="h-3" className={widths[i % widths.length]} />
            <Line box="mt-0.5 h-[21px]" bar="h-2.5" className="w-32" />
            <Line box="mt-0.5 h-[19px]" bar="h-[9px]" className="w-28" />
            {summary && (
              <div className="mt-2.5">
                <Line box="h-[22px]" bar="h-2.5" className="w-full" />
                <Line box="h-[22px]" bar="h-2.5" className="w-4/5" />
              </div>
            )}
          </div>
          <StaticEdit className="-mt-1" />
        </li>
      ))}
    </ol>
  );
}

/**
 * The profile before it loads. Headings and buttons are real; only what you've written about yourself shimmers.
 * A cached profile decides each section's shape; without one the strength card follows the signed-in user's
 * completion, and Featured and Achievements are drawn as most profiles have them: a résumé tile and an invite,
 * and no achievements yet.
 */
export function ProfileSkeleton() {
  const { user } = useAuth();
  const profile = useQueryClient().getQueryData(["candidate", "profile"]);
  const completion = profile?.completion ?? user?.profile_completion ?? 0;
  const featured = profile?.featured.length ?? 0;
  const experience = profile?.experience.length ?? 2;
  const education = profile?.education.length ?? 1;
  const achievements = profile?.achievements.length ?? 0;
  return (
    <div role="status" aria-label="Loading" className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="@container p-6 sm:p-7 xl:sticky xl:top-24">
          <div className="flex flex-col gap-6 @xl:flex-row @xl:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Skeleton className="size-20 shrink-0 !rounded-full" />
              <div className="min-w-0 flex-1">
                <Line box="h-7" bar="h-[17px]" className="w-40" />
                <div className="mt-1">
                  <Line box="h-5" bar="h-2.5" className="w-52" />
                  <Line box="h-5" bar="h-2.5" className="w-32" />
                </div>
              </div>
            </div>
            <span aria-hidden className={buttonClass("secondary", "md", "pointer-events-none w-full @xl:w-auto")}>
              Edit profile
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 border-t border-hairline @xl:grid-cols-2 @xl:gap-x-10">
            <ul className="space-y-3 py-6">
              {["w-36", "w-48", "w-44", "w-40"].map((w) => (
                <li key={w} className="flex items-start gap-3">
                  <Skeleton className="mt-0.5 size-4 shrink-0 !rounded-[5px]" />
                  <Line box="h-5" bar="h-2.5" className={w} />
                </li>
              ))}
            </ul>
            <div className="border-t border-hairline py-5 @xl:border-t-0">
              <PartHead title="Links" />
              <ul className="-mx-2 mt-2">
                {["w-14", "w-16", "w-[4.5rem]"].map((w, i) => (
                  <li key={w} className="flex h-11 items-center gap-3 px-2">
                    <Skeleton className="size-7 shrink-0 !rounded-[8px]" />
                    <Line box="h-5" bar="h-2.5" className={w} />
                    <span className="flex min-w-0 flex-1 justify-end">
                      <Line box="h-5" bar="h-2.5" className={i === 1 ? "w-16" : "w-24"} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-hairline pt-5">
            <PartHead title="Skills" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["w-16", "w-14", "w-20", "w-12", "w-[4.5rem]", "w-16"].map((w, i) => (
                <Skeleton key={i} className={`h-[27px] !rounded-full ${w}`} />
              ))}
            </div>
          </div>
        </Card>

        <div className="min-w-0 space-y-6">
          {completion < 100 && (
            <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
              <SkeletonCircle size={72} />
              <div className="min-w-0 flex-1">
                <h2 className="text-title-3">Finish your profile.</h2>
                <p className="mt-0.5 text-[15px] text-ink-2">Recruiters see it with every application you send.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {["w-40", "w-32", "w-36"].map((w) => (
                    <Skeleton key={w} className={`h-8 ${w} !rounded-full`} />
                  ))}
                </div>
              </div>
            </Card>
          )}

          <Section title="About" action={<StaticEdit />}>
            {["w-full", "w-full", "w-2/3"].map((w, i) => (
              <Line key={i} box="h-[26px]" bar="h-3" className={w} />
            ))}
          </Section>

          <Section title="Featured" action={featured > 0 && <StaticAdd>Add</StaticAdd>}>
            <div className="@container">
              <ul className="-mx-6 grid auto-cols-[78%] grid-flow-col gap-3 overflow-hidden px-6 @md:mx-0 @md:auto-cols-auto @md:grid-flow-row @md:grid-cols-2 @md:gap-4 @md:px-0 @3xl:grid-cols-3">
                {Array.from({ length: 1 + Math.max(featured, 1) }, (_, i) => (
                  <li key={i} className="flex min-w-0 flex-col overflow-hidden rounded-[20px] ring-1 ring-hairline">
                    <Skeleton className="h-[120px] !rounded-none" />
                    <div className="px-4 pt-3.5 pb-4">
                      <Line box="h-5" bar="h-[11px]" className={i === 1 ? "w-28" : "w-24"} />
                      <Line box="mt-0.5 h-[19px]" bar="h-[9px]" className="w-20" />
                      <div className="mt-2">
                        <Line box="h-5" bar="h-2.5" className="w-full" />
                        <Line box="h-5" bar="h-2.5" className="w-3/5" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Section>

          <Section title="Experience" action={<StaticAdd>Add role</StaticAdd>}>
            {experience ? <TimelineOutline count={experience} summary widths={["w-52", "w-40"]} /> : <BlankOutline />}
          </Section>

          <Section title="Education" action={<StaticAdd>Add education</StaticAdd>}>
            {education ? <TimelineOutline count={education} widths={["w-56", "w-44"]} /> : <BlankOutline />}
          </Section>

          <Section title="Achievements" action={<StaticAdd>Add</StaticAdd>}>
            {achievements ? <TimelineOutline count={achievements} widths={["w-48", "w-36"]} /> : <BlankOutline />}
          </Section>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ test pre-check */

/** How many rules the test's rules card lists: one per proctoring switch, the violation limit and the timer. */
function ruleCount(p, limit) {
  const switches = ["fullscreen", "tab_switch", "copy_paste", "screenshots", "webcam", "microphone"];
  return switches.filter((k) => p[k]).length + (limit ? 1 : 0) + 1;
}

const RULE_WIDTHS = ["w-4/5", "w-3/5", "w-2/3", "w-3/4", "w-[70%]", "w-1/2", "w-4/5"];

/**
 * The pre-test check before the round loads, the whole window. The header with its way out, the rules card's
 * heading, the rule every test has and the consent line are real; the round and its checks shimmer. An
 * application opened a moment ago is in the cache, so its round decides the instructions card, the rules, the
 * camera and the device checks. Without it, a webcam test with instructions is drawn, the usual kind.
 */
export function PreCheckSkeleton() {
  const { applicationId = "", roundId = "" } = useParams();
  const application = useQueryClient().getQueryData(["candidate", "application", Number(applicationId)]);
  const round = application?.rounds.find((r) => r.id === Number(roundId));
  const p = round?.proctoring;
  const instructions = round ? !!round.instructions : true;
  const rules = p ? ruleCount(p, round.violation_limit) - 1 : 4;
  const webcam = p ? p.webcam : true;
  const checks = p ? [p.webcam, p.microphone, p.fullscreen, window.innerWidth < 900].filter(Boolean).length : 3;
  return (
    <div role="status" aria-label="Loading" className="min-h-dvh bg-canvas">
      <FocusHeader
        icon={<ShieldCheck className="text-success" />}
        label="Secure assessment"
        exitTo={`/applications/${applicationId}`}
      />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 shrink-0 !rounded-[28%]" />
            <div className="min-w-0 flex-1">
              <Line box="h-[21px]" bar="h-2.5" className="w-48" />
              <TitleLine className="w-[min(18rem,100%)]" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-[6.5rem] !rounded-full" />
            <Skeleton className="h-6 w-[6.75rem] !rounded-full" />
          </div>
          {instructions && (
            <Card className="mt-8 p-6">
              <h2 className="text-headline">Instructions</h2>
              <div className="mt-2">
                {["w-full", "w-2/3"].map((w) => (
                  <Line key={w} box="h-[22px]" bar="h-[11px]" className={w} />
                ))}
              </div>
            </Card>
          )}
          <Card className="mt-6 p-6">
            <h2 className="text-headline flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" />
              Test rules
            </h2>
            <ul className="mt-4 space-y-3.5">
              {RULE_WIDTHS.slice(0, rules).map((w, i) => (
                <li key={i} className="flex items-start gap-3.5">
                  <Skeleton className="size-8 shrink-0 !rounded-[10px]" />
                  <Line box="min-w-0 flex-1 pt-1 h-[25px]" bar="h-2.5" className={w} />
                </li>
              ))}
              <li className="flex items-start gap-3.5 text-[14.5px] text-ink-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-fill text-ink-2 [&_svg]:size-4">
                  <Timer />
                </span>
                <span className="pt-1">
                  The timer can't be paused. Your answers are submitted automatically when time is up.
                </span>
              </li>
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          {webcam && <Skeleton className="aspect-[4/3] !rounded-card" />}
          {checks > 0 && (
            <Card className="divide-y divide-hairline px-5 py-2">
              {["w-16", "w-24", "w-20", "w-24"].slice(0, checks).map((w, i) => (
                <div key={i} className="flex items-start gap-3 py-3">
                  <Skeleton className="mt-0.5 size-9 shrink-0 !rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Line box="h-[22px]" bar="h-[11px]" className={w} />
                    <Line box="h-[19px]" bar="h-[9px]" className="w-[min(13rem,100%)]" />
                  </div>
                </div>
              ))}
            </Card>
          )}
          <Card className="p-5">
            <Checkbox
              className="pointer-events-none"
              checked={false}
              onChange={() => {}}
              label="I agree to the test rules"
              description="I'll work alone, and I understand that the activity above is recorded and shared with the hiring team."
            />
            <Skeleton className="mt-5 h-12 !rounded-full" />
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ live session lobby */

/** "Before you join" items that every session shares, so the lobby can show them before the session loads. */
const ALWAYS = [
  "Use a laptop or desktop with Chrome, Edge or Firefox.",
  "Sit somewhere quiet with good light on your face.",
  "Close other apps and silence notifications.",
];

/** The session's round and application, from the session itself or an application page opened before it. */
function useCachedSession(id) {
  const qc = useQueryClient();
  const session = qc.getQueryData(["candidate", "session", id]);
  if (session) return { application: session.application, round: session.round };
  for (const [, a] of qc.getQueriesData({ queryKey: ["candidate", "application"] })) {
    const round = a?.rounds?.find((r) => r.session?.id === id);
    if (round) return { application: a.id, round };
  }
  return null;
}

/**
 * The lobby before the session loads, the whole window. Headings, the checklist, the camera labels and the
 * consent line are real; the round, its time and the join button shimmer.
 */
export function LobbySkeleton() {
  const { id } = useParams();
  const known = useCachedSession(Number(id));
  const instructions = known ? !!known.round.instructions : true;
  const practical = known?.round.round_type === "live_practical";
  return (
    <div role="status" aria-label="Loading" className="min-h-dvh bg-canvas">
      <FocusHeader
        icon={<Video className="text-accent" />}
        label="Live session"
        exitTo={known ? `/applications/${known.application}` : "/applications"}
      />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_400px]">
        <div>
          <Line box="h-[21px]" bar="h-2.5" className="w-48" />
          <div className="mt-1">
            <TitleLine className="w-[min(20rem,100%)]" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-48 !rounded-full" />
            <Skeleton className="h-6 w-28 !rounded-full" />
          </div>

          <Card className="mt-8 p-6">
            <h2 className="text-headline">What to expect</h2>
            <div className="mt-2">
              {["w-full", "w-full", "w-1/2"].map((w, i) => (
                <Line key={i} box="h-[22px]" bar="h-[11px]" className={w} />
              ))}
            </div>
            {instructions && (
              <div className="mt-3">
                {["w-full", "w-2/5"].map((w) => (
                  <Line key={w} box="h-[22px]" bar="h-[11px]" className={w} />
                ))}
              </div>
            )}
          </Card>
          <Card className="mt-6 p-6">
            <h2 className="text-headline">Before you join</h2>
            <ul className="mt-3 space-y-2 text-[14px] text-ink-2">
              {[...ALWAYS.slice(0, 2), ...(practical ? ["Have your code editor and tools open and ready."] : []), ALWAYS[2]].map(
                (text) => (
                  <li key={text} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    {text}
                  </li>
                ),
              )}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <Skeleton className="aspect-video !rounded-2xl" />
            <div className="mt-3 flex items-center gap-4 text-[13px] text-ink-2">
              <span className="flex items-center gap-1.5">
                <Camera className="size-3.5" />
                Camera
              </span>
              <span className="flex flex-1 items-center gap-2">
                <Mic className="size-3.5 shrink-0" />
                <span className="h-1.5 flex-1 rounded-full bg-fill" />
              </span>
            </div>
            <Checkbox
              className="pointer-events-none mt-5"
              checked={false}
              onChange={() => {}}
              label="I agree to this session being recorded"
              description="Optional. Recordings are only used by the hiring team to review the session."
            />
            <Skeleton className="mt-5 h-12 !rounded-full" />
            <div className="mt-3 flex justify-center">
              <Line box="h-[19px]" bar="h-[9px]" className="w-40" />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
