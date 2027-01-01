import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  FileText,
  History,
  Mail,
  MailWarning,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { useTitle } from "@/components/domain";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FilterSelect,
  IconTile,
  Marker,
  PageHeader,
  SearchField,
  Skeleton,
} from "@/components/ui";
import { api, qs } from "@/lib/api";
import { dayName, groupByDay, plural, timeOfDay } from "@/lib/format";

/* What each kind of line looks like, and the words the Type filter uses for it. */
const KIND = {
  admin: { label: "Admin actions", icon: <ShieldCheck />, gradient: "from-[#93a8ff] to-[#4f5ee8]" },
  account: { label: "Sign-ups", icon: <UserPlus />, gradient: "from-[#5de38a] to-[#1fae5b]" },
  company: { label: "Companies", icon: <Building2 />, gradient: "from-[#64d2ff] to-[#0a84ff]" },
  job: { label: "Jobs", icon: <Briefcase />, gradient: "from-[#ffb340] to-[#ff7a1a]" },
  application: { label: "Applications", icon: <FileText />, gradient: "from-[#c4a5ff] to-[#8e5cf0]" },
  proctoring: { label: "Test alerts", icon: <AlertTriangle />, gradient: "from-[#ff8fb1] to-[#e8467c]" },
  email: { label: "Emails", icon: <Mail />, gradient: "from-[#5eead4] to-[#0d9488]" },
};

const TYPES = [
  { value: "", label: "Everything" },
  ...Object.entries(KIND).map(([value, k]) => ({ value, label: k.label })),
  { value: "failed", label: "Failed emails" },
];

const WHEN = [
  { value: "", label: "Any time" },
  { value: "0", label: "Today" },
  { value: "6", label: "Last 7 days" },
  { value: "29", label: "Last 30 days" },
];

export default function AdminActivity() {
  useTitle("Activity");
  const [type, setType] = useState("");
  const [when, setWhen] = useState("");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(text.trim()), 300);
    return () => window.clearTimeout(t);
  }, [text]);

  const params = {
    kind: type === "failed" ? "email" : type || undefined,
    failed: type === "failed" ? "true" : undefined,
    since: when ? format(subDays(new Date(), Number(when)), "yyyy-MM-dd") : undefined,
    search: search || undefined,
  };
  const query = useInfiniteQuery({
    queryKey: ["admin", "activity", params],
    queryFn: ({ pageParam }) => api.get(`/admin/activity/${qs({ ...params, page: pageParam, page_size: 50 })}`),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  });
  const summary = useQuery({ queryKey: ["admin", "activity", "summary"], queryFn: () => api.get("/admin/activity/summary/") });

  const rows = query.data?.pages.flatMap((p) => p.results) ?? [];
  const today = summary.data ? Object.values(summary.data.today).reduce((a, b) => a + b, 0) : 0;
  const failed = summary.data?.failed_emails_today ?? 0;
  const filtered = Boolean(type || when || search);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Activity"
        subtitle={
          summary.isPending ? (
            <span aria-hidden className="skeleton inline-block h-4 w-80 max-w-full align-middle !rounded-full" />
          ) : (
            <>
              <Marker>{plural(today, "thing")} happened</Marker> in the last 24 hours
              {failed > 0 ? (
                <>
                  , and <span className="font-medium text-danger">{plural(failed, "email")} failed</span>.
                </>
              ) : (
                "."
              )}
            </>
          )
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchField value={text} onChange={setText} placeholder="Search names, emails, jobs" className="w-full sm:w-72" />
        <FilterSelect label="Type" value={type} onChange={setType} options={TYPES} />
        <FilterSelect label="When" value={when} onChange={setWhen} options={WHEN} />
        {query.data && (
          <span className="ml-auto text-[14px] text-ink-2 tabular-nums max-sm:hidden">
            {plural(query.data.pages[0].count, "line")}
          </span>
        )}
      </div>

      {query.isPending ? (
        <Card className="p-2">
          <ActivitySkeleton />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<History className="size-6" />}
            title={filtered ? "Nothing matches" : "Nothing has happened yet"}
            body={
              filtered
                ? "Try another type, a longer time, or different words."
                : "Sign-ups, admin actions, applications, test alerts and emails are listed here as they happen."
            }
            action={
              filtered ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setType("");
                    setWhen("");
                    setText("");
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {groupByDay(rows, (r) => r.created_at).map((day) => (
            <section key={day.key}>
              <h2 className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-ink-3 uppercase">
                {dayName(day.date)}
              </h2>
              <Card className="divide-y divide-hairline p-2">
                {day.items.map((r) => (
                  <ActivityRow key={r.id} row={r} />
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}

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

function ActivityRow({ row }) {
  const kind = KIND[row.kind] ?? KIND.admin;
  const who = row.actor_name || row.actor_label;
  const title = row.link ? (
    <Link to={row.link} className="hover:text-accent">
      {row.summary}
    </Link>
  ) : (
    row.summary
  );
  return (
    <div className="flex items-start gap-3 px-3 py-3">
      <IconTile
        size={36}
        icon={row.failed ? <MailWarning /> : kind.icon}
        gradient={row.failed ? "from-[#ff8a80] to-[#e5372c]" : kind.gradient}
        title={row.kind_label}
      />
      <div className="min-w-0 flex-1">
        <div className="text-[15px] leading-snug font-medium break-words">{title}</div>
        {row.detail && <div className="mt-0.5 text-[13.5px] break-words whitespace-pre-line text-ink-2">{row.detail}</div>}
        <div className="mt-1 text-[12.5px] text-ink-3">
          {timeOfDay(row.created_at)}
          {who && <> · by {who}</>} · {row.kind_label}
        </div>
      </div>
      {row.failed && (
        <Badge tone="danger" dot>
          Failed
        </Badge>
      )}
    </div>
  );
}

/** The feed in outline: a day heading, then rows of icon, title, detail and time. */
function ActivitySkeleton() {
  const rows = ["w-3/5", "w-2/3", "w-1/2", "w-[70%]", "w-[55%]", "w-3/5"];
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-hairline">
      {rows.map((w, i) => (
        <div key={i} className="flex items-start gap-3 px-3 py-3">
          <Skeleton className="size-9 shrink-0 !rounded-[10px]" />
          <div className="min-w-0 flex-1 pt-[3px]">
            <Skeleton className={`h-3.5 ${w} !rounded-full`} />
            <Skeleton className="mt-[9px] h-2.5 w-28 !rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
