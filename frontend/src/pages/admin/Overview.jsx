import { useQuery } from "@tanstack/react-query";
import { Briefcase, Building2, UserPlus } from "lucide-react";

import { useTitle } from "@/components/domain";
import { Greeting, NumberStrip, NumberStripSkeleton, Token } from "@/components/layout/Greeting";
import { CardHead, SectionHeading } from "@/components/layout/Masthead";
import { Card, ProgressBar, Scribble, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { spell } from "@/lib/format";

const sum = (o = {}) => Object.values(o).reduce((a, b) => a + b, 0);

const NUMBERS = [
  { label: "People", to: "/admin/users" },
  { label: "Companies", to: "/admin/companies" },
  { label: "Live jobs", to: "/admin/jobs" },
  { label: "Applications" },
  { label: "Hired" },
];

const BREAKDOWNS = [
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

/** "Three new people", or "three new people" further into a sentence. */
function count(n, one, many, first) {
  const word = spell(n);
  return `${first ? word : word.toLowerCase()} ${n === 1 ? one : many}`;
}

/** A list read aloud: "a", "a and b", "a, b, and c". */
function spoken(parts) {
  return parts.map((part, i) => (
    <span key={i}>
      {i > 0 && (parts.length > 2 ? (i === parts.length - 1 ? ", and " : ", ") : " and ")}
      {part}
    </span>
  ));
}

/** "⟨One company⟩ is waiting for review, ⟨two new people⟩ joined this week, and ⟨seven jobs⟩ are live." */
function Sentence({ s }) {
  const pending = s.companies.pending ?? 0;
  const joined = s.new_users_this_week;
  const live = s.jobs.published ?? 0;

  const parts = [
    pending ? (
      <>
        <Token to="/admin/companies" tone="bg-violet-soft">
          <Building2 className="size-[0.72em] text-violet" />
          {count(pending, "company", "companies", true)}
        </Token>{" "}
        {pending === 1 ? "is" : "are"} waiting for review
      </>
    ) : (
      "Nothing is waiting for review"
    ),
  ];
  if (joined) {
    parts.push(
      <>
        <Token to="/admin/users" tone="bg-accent-soft">
          <UserPlus className="size-[0.72em] text-accent" />
          {count(joined, "new person", "new people")}
        </Token>{" "}
        joined this week
      </>,
    );
  }
  if (live) {
    parts.push(
      <>
        <Token to="/admin/jobs" tone="bg-fill">
          <Briefcase className="size-[0.72em] text-ink-2" />
          {count(live, "job", "jobs")}
        </Token>{" "}
        {live === 1 ? "is" : "are"} live
      </>,
    );
  }

  if (parts.length === 1 && !pending) {
    return (
      <>
        Nothing is waiting for review. Enjoy <Scribble>the quiet</Scribble>.
      </>
    );
  }
  return <>{spoken(parts)}.</>;
}

/** How one kind of thing splits up, each part as a bar of the whole. */
function Breakdown({ title, to, link, data, rows }) {
  const total = sum(data) || 1;
  return (
    <Card>
      <CardHead title={title} to={to} label={link} />
      <ul className="space-y-4 px-6 pt-1 pb-6">
        {rows.map((row) => (
          <li key={row.key}>
            <div className="mb-1.5 flex justify-between text-[14px]">
              <span className="text-ink-2">{row.label}</span>
              <span className="font-medium tabular-nums">{data[row.key] ?? 0}</span>
            </div>
            <ProgressBar value={(100 * (data[row.key] ?? 0)) / total} tone={row.tone} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The same cards before the counts arrive: titles, links and labels as they are, each count and bar shimmering. */
function BreakdownSkeleton({ title, to, link, rows }) {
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

export default function AdminOverview() {
  useTitle("Overview");
  const user = useUser();
  const { data: s, isPending } = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get("/admin/stats/") });

  return (
    <div className="space-y-16 pt-2 sm:space-y-20">
      <div className="space-y-10 sm:space-y-12">
        <Greeting name={user.first_name || user.full_name} loading={isPending} sentence={s && <Sentence s={s} />} />
        {s ? (
          <NumberStrip
            label="The platform at a glance"
            series={s.series}
            items={[s.users, sum(s.companies), s.jobs.published ?? 0, s.applications, s.hired].map((value, i) => ({
              ...NUMBERS[i],
              value,
            }))}
          />
        ) : (
          isPending && <NumberStripSkeleton items={NUMBERS} />
        )}
      </div>
      <section>
        <SectionHeading lead="Everyone on SkillHire." rest="Who's here and what's live." />
        <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
          {BREAKDOWNS.map((b) =>
            s ? (
              <Breakdown key={b.title} {...b} data={b.data(s)} />
            ) : (
              <BreakdownSkeleton key={b.title} {...b} />
            ),
          )}
        </div>
      </section>
    </div>
  );
}
