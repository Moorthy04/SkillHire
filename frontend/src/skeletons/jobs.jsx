import clsx from "clsx";
import { ArrowLeft, ChevronDown, Info, MapPin, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import { JobCardOutline } from "@/components/candidate/outlines";
import { Card, Skeleton } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { EMPLOYMENT, WORK_MODE } from "@/lib/format";

/*
 * The public job pages' placeholders. They draw inside the signed-in window and inside the visitor's page alike,
 * so they carry no wrapper of their own. While sign-in is still being checked, the candidate's version is drawn,
 * as candidates are most of the people browsing jobs.
 */

/** Whose version of the page to draw: "candidate", "hr", "super_admin", or null for a visitor. */
function useViewer() {
  const { user, loading } = useAuth();
  return user?.role ?? (loading ? "candidate" : null);
}

const ORDER_LABEL = { deadline: "Closing soon", "-salary_max": "Highest pay" };

/** Job cards on the way, in the page's grid. The save button's slot is kept only for candidates. */
export function JobGridOutline({ bookmark }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <JobCardOutline key={i} index={i} bookmark={bookmark} />
      ))}
    </div>
  );
}

/** A filter chip, drawn as the page draws it but not yet live. */
function StaticChip({ active, children }) {
  return (
    <span
      className={clsx(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium",
        active ? "bg-ink text-canvas" : "bg-fill text-ink",
      )}
    >
      {children}
    </span>
  );
}

/**
 * The jobs page before its code arrives: the title, the search pill, the filter chips and the sort menu are drawn
 * as they'll be, set from the address, with the count and the cards shimmering under them.
 */
export function JobsSkeleton() {
  const [params] = useSearchParams();
  const viewer = useViewer();
  const search = params.get("search") ?? "";
  const location = params.get("location") ?? "";
  const workMode = params.get("work_mode") ?? "";
  const employment = params.get("employment_type") ?? "";
  const filtered = !!(search || location || workMode || employment);
  return (
    <div role="status" aria-label="Loading">
      <h1 className="text-title-1 mb-8">Jobs</h1>

      <div
        aria-hidden
        className="card flex flex-col gap-1 p-2 sm:h-16 sm:flex-row sm:items-center sm:gap-0 sm:rounded-full"
      >
        <div className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full px-4">
          <Search className="size-5 shrink-0 text-ink-3" />
          <span className={clsx("min-w-0 flex-1 truncate text-[17px]", search ? "text-ink" : "text-ink-3")}>
            {search || "Role, company or skill"}
          </span>
        </div>
        <span className="mx-2 hidden h-7 w-px bg-hairline sm:block" />
        <span className="mx-4 h-px bg-hairline sm:hidden" />
        <div className="flex h-12 items-center gap-3 rounded-full px-4 sm:w-64">
          <MapPin className="size-5 shrink-0 text-ink-3" />
          <span className={clsx("min-w-0 flex-1 truncate text-[17px]", location ? "text-ink" : "text-ink-3")}>
            {location || "Anywhere"}
          </span>
        </div>
      </div>

      <div aria-hidden className="mt-5 flex flex-wrap items-center gap-2">
        {Object.keys(WORK_MODE).map((m) => (
          <StaticChip key={m} active={workMode === m}>
            {WORK_MODE[m]}
          </StaticChip>
        ))}
        <span className="mx-1 h-5 w-px bg-hairline" />
        {Object.keys(EMPLOYMENT).map((t) => (
          <StaticChip key={t} active={employment === t}>
            {EMPLOYMENT[t]}
          </StaticChip>
        ))}
        {filtered && <span className="ml-1 text-[14px] font-medium text-accent">Clear</span>}
      </div>

      <div aria-hidden className="mt-10 mb-4 flex items-center justify-between gap-3">
        <span className="text-[15px] font-medium text-ink-2">
          <span className="flex h-[22px] items-center">
            <Skeleton className="h-3.5 w-24 !rounded-full" />
          </span>
        </span>
        <span className="flex h-9 items-center gap-1 rounded-full px-3 text-[14px] font-medium text-ink-2">
          {ORDER_LABEL[params.get("ordering")] ?? "Newest first"}
          <ChevronDown className="size-4" />
        </span>
      </div>

      <JobGridOutline bookmark={viewer === "candidate"} />
    </div>
  );
}

/* ------------------------------------------------------------------ job detail */

/** A section of the role card; a title not known yet (the company's name) shimmers on the heading's line. */
function Section({ children, title }) {
  return (
    <section className="px-6 py-8 sm:px-9 [&+&]:border-t [&+&]:border-hairline">
      {title ? (
        <h2 className="text-title-3">{title}</h2>
      ) : (
        <div className="flex h-6 items-center">
          <Skeleton className="h-[15px] w-40 !rounded-full" />
        </div>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Bars standing in for a paragraph, each on the real line box so the text lands where the bars were. */
function Lines({ widths, box = "h-[27px]", bar = "h-[13px]" }) {
  return widths.map((w, i) => (
    <div key={i} className={clsx("flex items-center", box)}>
      <Skeleton className={clsx(bar, w, "!rounded-full")} />
    </div>
  ));
}

/** What sits under the salary: the apply button for candidates, a sign-up nudge for visitors, a note for staff. */
function ApplyBody({ viewer }) {
  if (viewer && viewer !== "candidate") {
    return (
      <div className="flex gap-3 rounded-2xl bg-fill px-4 py-3 text-[14px] text-ink-2">
        <Info className="mt-0.5 size-4 shrink-0" />
        Only candidate accounts can apply.
      </div>
    );
  }
  return (
    <>
      <Skeleton className="h-12 w-full !rounded-full" />
      {!viewer && (
        <p className="mt-3 text-center text-[13px] text-ink-2">
          New here? <span className="font-medium text-accent">Create an account</span>
        </p>
      )}
    </>
  );
}

/**
 * The job page in outline: the back link and header, the role card with its sections, round timeline and the
 * company, and the apply panel with its real labels.
 */
export function JobDetailSkeleton() {
  const viewer = useViewer();
  return (
    <div role="status" aria-label="Loading">
      <Link
        to="/jobs"
        className="mb-8 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Jobs
      </Link>
      <header className="mb-10">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 shrink-0 !rounded-[22%]" />
          <Skeleton className="h-4 w-48 !rounded-full" />
        </div>
        <div className="text-display mt-5 flex h-[1.03em] items-center">
          <Skeleton className="h-[0.74em] w-[min(40rem,85%)] !rounded-full" />
        </div>
        <div className="mt-4 flex h-[28px] items-center">
          <Skeleton className="h-4 w-60 max-w-full !rounded-full" />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {["w-20", "w-16", "w-24", "w-14", "w-20"].map((w, i) => (
            <Skeleton key={i} className={clsx("h-[33px] !rounded-full", w)} />
          ))}
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <Section title="The role">
            <Lines widths={["w-full", "w-[96%]", "w-full", "w-[88%]", "w-3/5"]} />
          </Section>
          <Section title="What you'll do">
            <ul className="space-y-2.5">
              {["w-4/5", "w-2/3", "w-3/4", "w-1/2"].map((w, i) => (
                <li key={i} className="flex h-[25.5px] items-center gap-3">
                  <span className="size-1.5 shrink-0 rounded-full bg-fill-2" />
                  <Skeleton className={clsx("h-[13px] !rounded-full", w)} />
                </li>
              ))}
            </ul>
          </Section>
          <Section title="How you're assessed">
            <ol>
              {["w-36", "w-48", "w-40"].map((w, i, all) => (
                <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < all.length - 1 && (
                    <span aria-hidden className="absolute top-12 left-[19px] h-[calc(100%-52px)] w-[2px] rounded-full bg-fill-2" />
                  )}
                  <Skeleton className="size-10 shrink-0 !rounded-[28%]" />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex h-6 items-center">
                      <Skeleton className={clsx("h-3.5 !rounded-full", w)} />
                    </div>
                    <div className="mt-0.5 flex h-5 items-center">
                      <Skeleton className="h-3 w-44 max-w-full !rounded-full" />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 flex items-start gap-2.5 rounded-2xl bg-fill/70 px-4 py-3 text-[14px] text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0" />
              Each round has a cutoff. You'll know if you're through before the next one opens.
            </p>
          </Section>
          <Section>
            <Lines widths={["w-full", "w-[92%]", "w-1/2"]} />
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
              {["w-20", "w-24", "w-16"].map((w) => (
                <div key={w} className="flex h-[21px] items-center">
                  <Skeleton className={clsx("h-3 !rounded-full", w)} />
                </div>
              ))}
            </div>
          </Section>
        </Card>
        <div className="lg:sticky lg:top-28">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex h-[27.5px] items-center">
                  <Skeleton className="h-5 w-44 !rounded-full" />
                </div>
                <div className="mt-1 flex h-[18px] items-center">
                  <Skeleton className="h-3 w-24 !rounded-full" />
                </div>
              </div>
              {viewer === "candidate" && <Skeleton className="-mr-2 h-8 w-[76px] !rounded-full" />}
            </div>
            <div className="mt-5">
              <ApplyBody viewer={viewer} />
            </div>
            <dl className="mt-6 divide-y divide-hairline border-t border-hairline">
              {[
                ["Location", "w-20"],
                ["Work", "w-14"],
                ["Type", "w-16"],
                ["Experience", "w-20"],
                ["Openings", "w-5"],
                ["Closes", "w-24"],
              ].map(([label, w]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-3 text-[14px]">
                  <dt className="text-ink-2">{label}</dt>
                  <dd className="flex h-5 items-center">
                    <Skeleton className={clsx("h-3.5 !rounded-full", w)} />
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
