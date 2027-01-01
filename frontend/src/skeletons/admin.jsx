import clsx from "clsx";
import { ChevronRight } from "lucide-react";

import { Greeting, NumberStripSkeleton } from "@/components/layout/Greeting";
import { CardHead, SectionHeading } from "@/components/layout/Masthead";
import { TableSkeleton } from "@/components/site/Table";
import { Card, FilterSelect, PageHeader, SearchField, Segmented, Skeleton } from "@/components/ui";

import { useAuth } from "@/lib/auth";

import { SubtitleSkeleton } from "./shared";

/*
 * The admin pages before their code or their data arrive. Titles, tabs and filters are drawn as they are (they
 * never change), and only what the server decides shimmers, so the page lands without moving.
 */

const noop = () => {};

/** How many placeholder rows a list shows: enough to fill a laptop screen. */
const ROWS = 8;

/** A count on the right of a filter row, like "120 lines", before it's known. */
export function CountSkeleton({ className }) {
  return <Skeleton className={clsx("ml-auto h-3.5 w-16 !rounded-full max-sm:hidden", className)} />;
}

/** The tabs and search at the top of a list card, drawn for real but asleep. */
function Toolbar({ tabs, search }) {
  return (
    <div inert aria-hidden className="flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-4">
      <Segmented
        loading
        value={tabs[0]}
        onChange={noop}
        options={tabs.map((label) => ({ value: label, label, count: undefined }))}
      />
      <SearchField value="" onChange={noop} placeholder={search} className="w-full sm:w-72" />
    </div>
  );
}

/* ------------------------------------------------------------------ overview */

export const ADMIN_NUMBERS = [
  { label: "People", to: "/admin/users" },
  { label: "Companies", to: "/admin/companies" },
  { label: "Live jobs", to: "/admin/jobs" },
  { label: "Applications" },
  { label: "Hired" },
];

export const BREAKDOWNS = [
  {
    title: "People",
    to: "/admin/users",
    link: "All users",
    data: (s) => s.roles,
    rows: [
      { key: "candidate", label: "Candidates", tone: "accent" },
      { key: "hr", label: "Recruiters", tone: "violet" },
      { key: "super_admin", label: "Admins", tone: "neutral" },
    ],
  },
  {
    title: "Companies",
    to: "/admin/companies",
    link: "Review",
    data: (s) => s.companies,
    rows: [
      { key: "pending", label: "Pending review", tone: "warning" },
      { key: "verified", label: "Verified", tone: "success" },
      { key: "rejected", label: "Rejected", tone: "danger" },
    ],
  },
  {
    title: "Jobs",
    to: "/admin/jobs",
    link: "All jobs",
    data: (s) => s.jobs,
    rows: [
      { key: "draft", label: "Drafts", tone: "neutral" },
      { key: "published", label: "Live", tone: "success" },
      { key: "closed", label: "Closed", tone: "danger" },
    ],
  },
];

/** A breakdown card before the counts arrive: titles, links and labels as they are, each count and bar shimmering. */
export function BreakdownSkeleton({ title, to, link, rows }) {
  return (
    <Card>
      <CardHead title={title} to={to} label={link} />
      <ul className="space-y-4 px-6 pt-1 pb-6">
        {rows.map((row) => (
          <li key={row.key}>
            <div className="mb-1.5 flex items-center justify-between text-[14px]">
              <span className="text-ink-2">{row.label}</span>
              <Skeleton className="h-3.5 w-5 !rounded-full" />
            </div>
            <Skeleton className="h-1.5 w-full !rounded-full" />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function OverviewSkeleton() {
  const { user } = useAuth();
  return (
    <div role="status" aria-label="Loading" className="space-y-16 pt-2 sm:space-y-20">
      <div className="space-y-10 sm:space-y-12">
        {/* The real greeting, as the page draws it: the date and hello are known, the name once the user is. */}
        <Greeting name={user ? user.first_name || user.full_name : undefined} loading />
        <NumberStripSkeleton items={ADMIN_NUMBERS} />
      </div>
      <section>
        <SectionHeading lead="Everyone on SkillHire." rest="Who's here and what's live." />
        <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
          {BREAKDOWNS.map((b) => (
            <BreakdownSkeleton key={b.title} {...b} />
          ))}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ companies */

/* Name, @domain · city · joined, and badge widths per placeholder company. */
const COMPANY_ROWS = [
  ["w-32", "w-64", "w-[76px]"],
  ["w-40", "w-56", "w-[76px]"],
  ["w-28", "w-60", "w-[84px]"],
  ["w-36", "w-52", "w-[76px]"],
];

/** The review queue in outline: logo, name, domain line and verification badge, in the real list rows. */
export function CompanyRowsSkeleton() {
  return (
    <ul role="status" aria-label="Loading" className="divide-y divide-hairline border-t border-hairline">
      {Array.from({ length: ROWS }, (_, i) => {
        const [name, line, badge] = COMPANY_ROWS[i % COMPANY_ROWS.length];
        return (
          <li key={i} className="flex items-center gap-4 px-6 py-4">
            <Skeleton className="size-[42px] shrink-0 !rounded-[26%]" />
            <div className="min-w-0 flex-1 space-y-2 py-0.5">
              <Skeleton className={clsx("h-3.5 max-w-full !rounded-full", name)} />
              <Skeleton className={clsx("h-3 max-w-full !rounded-full", line)} />
            </div>
            <Skeleton className={clsx("h-6 shrink-0 !rounded-full", badge)} />
            <ChevronRight className="size-4 text-ink-3 opacity-50" />
          </li>
        );
      })}
    </ul>
  );
}

export function CompaniesSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <PageHeader title="Companies" subtitle={<SubtitleSkeleton w="w-[32rem]" />} />
      <Card>
        <Toolbar tabs={["Pending", "Verified", "Rejected", "All"]} search="Search name, domain or city" />
        <CompanyRowsSkeleton />
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ users */

export const USER_HEAD = ["Person", "Role", "Company", "Joined", ""];
const USER_COLS = [
  {
    kind: "person",
    avatar: 36,
    w: ["w-28", "w-32", "w-24", "w-36"],
    w2: ["w-44", "w-40", "w-48", "w-36"],
  },
  { kind: "pill", w: ["w-[84px]", "w-[92px]"] },
  { kind: "text", w: ["w-24", "w-4", "w-28", "w-20"] },
  // The date it joined, then "Seen 3 days ago" under it.
  { kind: "person", w: "w-24", w2: ["w-28", "w-24", "w-32"] },
  { kind: "button", w: "w-[98px]" },
];

export function UserTableSkeleton() {
  return <TableSkeleton head={USER_HEAD} cols={USER_COLS} rows={ROWS} />;
}

export function UsersSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <PageHeader title="Users" subtitle={<SubtitleSkeleton w="w-72" />} />
      <Card>
        <Toolbar tabs={["All", "Candidates", "Recruiters", "Admins"]} search="Search name or email" />
        <UserTableSkeleton />
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ jobs */

export const JOB_HEAD = ["Job", "Status", "Published", "Deadline", "Applicants", ""];
const JOB_COLS = [
  {
    kind: "person",
    w: ["w-44", "w-36", "w-52", "w-40"],
    w2: ["w-24", "w-28", "w-20", "w-32"],
  },
  { kind: "pill", w: "w-[64px]" },
  { kind: "text", w: "w-20" },
  { kind: "text", w: "w-20" },
  { kind: "text", w: ["w-4", "w-6"] },
  { kind: "button", w: "w-[104px]" },
];

export function JobTableSkeleton() {
  return <TableSkeleton head={JOB_HEAD} cols={JOB_COLS} rows={ROWS} />;
}

export function JobsSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <PageHeader title="Jobs" subtitle={<SubtitleSkeleton w="w-80" />} />
      <Card>
        <Toolbar tabs={["Live", "Drafts", "Closed", "All"]} search="Search title or company" />
        <JobTableSkeleton />
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ activity */

/* Per day, each row's title width and whether it has a detail line under it. */
const ACTIVITY_DAYS = [
  [
    ["w-3/5", true],
    ["w-2/3", false],
    ["w-1/2", true],
    ["w-[70%]", false],
    ["w-[55%]", true],
  ],
  [
    ["w-2/3", false],
    ["w-1/2", true],
    ["w-3/5", false],
  ],
];

/** The feed in outline: a day heading over a card of rows, each an icon, a title, maybe a detail, and the time. */
export function ActivityFeedSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      {ACTIVITY_DAYS.map((rows, d) => (
        <section key={d} aria-hidden>
          <div className="mb-2 flex h-[1.47em] items-center px-1 text-[13px]">
            <Skeleton className={clsx("h-3 !rounded-full", d ? "w-24" : "w-14")} />
          </div>
          <Card className="divide-y divide-hairline p-2">
            {rows.map(([w, detail], i) => (
              <div key={i} className="flex items-start gap-3 px-3 py-3">
                <Skeleton className="size-9 shrink-0 !rounded-[28%]" />
                <div className="min-w-0 flex-1">
                  <div className="flex h-[1.375em] items-center text-[15px]">
                    <Skeleton className={clsx("h-3.5 !rounded-full", w)} />
                  </div>
                  {detail && (
                    <div className="mt-0.5 flex h-[1.47em] items-center text-[13.5px]">
                      <Skeleton className="h-3 w-2/5 !rounded-full" />
                    </div>
                  )}
                  <div className="mt-1 flex h-[1.47em] items-center text-[12.5px]">
                    <Skeleton className="h-2.5 w-40 !rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

export function ActivitySkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-4xl">
      <PageHeader title="Activity" subtitle={<SubtitleSkeleton w="w-80" />} />
      <div inert aria-hidden className="mb-5 flex flex-wrap items-center gap-2">
        <SearchField value="" onChange={noop} placeholder="Search names, emails, jobs" className="w-full sm:w-72" />
        <FilterSelect label="Type" value="" onChange={noop} options={[{ value: "", label: "Everything" }]} />
        <FilterSelect label="When" value="" onChange={noop} options={[{ value: "", label: "Any time" }]} />
        <CountSkeleton />
      </div>
      <ActivityFeedSkeleton />
    </div>
  );
}
