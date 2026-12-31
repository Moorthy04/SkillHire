import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Building2, Check, ChevronRight, ExternalLink, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Button,
  Card,
  EmptyState,
  SearchField,
  KeyValue,
  Marker,
  Modal,
  OrgLogo,
  PageHeader,
  Scribble,
  Segmented,
  Skeleton,
  useConfirm,
} from "@/components/ui";
import { api, errorMessage, qs } from "@/lib/api";
import { ago, date, spell } from "@/lib/format";

import { Pager } from "./Pager";
import { VerificationBadge } from "./VerificationBadge";

function details(org) {
  return [
    { label: "Email domain", value: `@${org.domain}` },
    {
      label: "Website",
      value: org.website ? (
        <a
          href={org.website}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-accent hover:underline"
        >
          {org.website.replace(/^https?:\/\//, "")} <ExternalLink className="size-3.5" />
        </a>
      ) : (
        ""
      ),
    },
    { label: "Registration number", value: org.registration_number },
    { label: "Industry", value: org.industry },
    { label: "Size", value: org.size ? `${org.size} employees` : "" },
    { label: "Location", value: [org.city, org.state, org.country].filter(Boolean).join(", ") },
    { label: "Team members", value: org.member_count },
    { label: "Registered", value: `${date(org.created_at)} · ${ago(org.created_at)}` },
  ];
}

export function CompanyReview() {
  const kind = "companies";
  const [status, setStatus] = useState("pending");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const confirm = useConfirm();
  const qc = useQueryClient();

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [text]);

  const query = useQuery({
    queryKey: ["admin", kind, status, search, page],
    queryFn: () => api.get(`/admin/${kind}/${qs({ status: status === "all" ? undefined : status, search, page })}`),
    placeholderData: keepPreviousData,
  });
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get("/admin/stats/") });
  const counts = stats.data?.companies;
  const total = counts && Object.values(counts).reduce((a, b) => a + b, 0);
  const pending = counts?.pending ?? 0;
  const rows = query.data?.results ?? [];
  const open = rows.find((o) => o.id === openId) ?? null;

  const decide = useMutation({
    mutationFn: ({ id, decision, reason }) => api.post(`/admin/${kind}/${id}/verify/`, { status: decision, reason }),
    onSuccess: (org) => {
      toast.success(org.status === "verified" ? `${org.name} is verified` : `${org.name} was rejected`);
      qc.invalidateQueries({ queryKey: ["admin"] });
      setOpenId(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const verify = async (org) => {
    const ok = await confirm({
      title: `Verify ${org.name}?`,
      body: "Its recruiters will be able to publish jobs and run hiring rounds.",
      confirm: "Verify",
    });
    if (ok) decide.mutate({ id: org.id, decision: "verified" });
  };

  const reject = async (org) => {
    const reason = await confirm({
      title: `Reject ${org.name}?`,
      body: "They'll see your reason and can update their details to resubmit.",
      confirm: "Reject",
      danger: true,
      reason: { label: "Reason", required: true },
    });
    if (typeof reason === "string") decide.mutate({ id: org.id, decision: "rejected", reason });
  };

  return (
    <div>
      <PageHeader
        title="Companies"
        subtitle={
          stats.isPending ? (
            <span aria-hidden className="skeleton inline-block h-4 w-[32rem] max-w-full align-middle !rounded-full" />
          ) : pending ? (
            <>
              <Marker>
                {spell(pending)} {pending === 1 ? "company is" : "companies are"}
              </Marker>{" "}
              waiting to be checked before their jobs can go live.
            </>
          ) : (
            "Check each company is real before its jobs can go live."
          )
        }
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-4">
          <Segmented
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { value: "pending", label: "Pending", count: counts && pending },
              { value: "verified", label: "Verified", count: counts && (counts.verified ?? 0) },
              { value: "rejected", label: "Rejected", count: counts && (counts.rejected ?? 0) },
              { value: "all", label: "All", count: total },
            ]}
          />
          <SearchField value={text} onChange={setText} placeholder="Search name, domain or city" className="w-full sm:w-72" />
        </div>
        {query.isPending ? (
          <CompaniesSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-6" />}
            title={search ? "No companies match" : status === "pending" ? "The queue is clear" : "No companies here"}
            body={
              search ? (
                "Try a different name, domain or city."
              ) : status === "pending" ? (
                <>
                  You're all <Scribble>caught up</Scribble>. New companies appear here as soon as they sign up.
                </>
              ) : (
                "Try another filter."
              )
            }
            action={
              search ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setText("");
                    setSearch("");
                  }}
                >
                  Clear search
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-hairline border-t border-hairline">
            {rows.map((org) => (
              <li key={org.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(org.id)}
                  className="flex w-full items-center gap-4 px-6 py-4 text-left transition-colors hover:bg-fill/50"
                >
                  <OrgLogo name={org.name} src={org.logo} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{org.name}</div>
                    <div className="truncate text-[13px] text-ink-2">
                      @{org.domain}
                      {org.city && ` · ${org.city}`} · joined {ago(org.created_at)}
                    </div>
                  </div>
                  <VerificationBadge status={org.status} />
                  <ChevronRight className="size-4 text-ink-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Pager count={query.data?.count ?? 0} page={page} onPage={setPage} />
      </Card>

      <Modal
        open={!!open}
        onClose={() => setOpenId(null)}
        side
        title={open?.name}
        description={open ? <VerificationBadge status={open.status} /> : undefined}
        footer={
          open && (
            <>
              {open.status !== "rejected" && (
                <Button variant="danger-soft" icon={<X className="size-4" />} onClick={() => reject(open)}>
                  Reject
                </Button>
              )}
              {open.status !== "verified" && (
                <Button
                  variant="success"
                  icon={<Check className="size-4" />}
                  loading={decide.isPending}
                  onClick={() => verify(open)}
                >
                  Verify
                </Button>
              )}
            </>
          )
        }
      >
        {open && (
          <div className="space-y-6 pb-4">
            <div className="flex items-center gap-4">
              <OrgLogo name={open.name} src={open.logo} size={72} />
              <div className="text-[14px] text-ink-2">
                Check the website, email domain and registration number match a real company.
              </div>
            </div>
            {open.status === "rejected" && open.rejection_reason && (
              <div className="rounded-2xl bg-danger-soft px-4 py-3 text-[14px] text-danger">
                Rejected: {open.rejection_reason}
              </div>
            )}
            <dl className="grid gap-5 sm:grid-cols-2">
              {details(open).map((d) => (
                <KeyValue key={d.label} label={d.label}>
                  {d.value}
                </KeyValue>
              ))}
            </dl>
            {open.about && (
              <div>
                <div className="text-[13px] text-ink-2">About</div>
                <p className="mt-1 whitespace-pre-line text-[15px]">{open.about}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

/* Name, @domain · city · joined, and badge widths per placeholder company. */
const COMPANY_ROWS = [
  ["w-32", "w-64", "w-[76px]"],
  ["w-40", "w-56", "w-[76px]"],
  ["w-28", "w-60", "w-[84px]"],
  ["w-36", "w-52", "w-[76px]"],
];

/** The review queue in outline: logo, name, domain line and verification badge, in the real list rows. */
function CompaniesSkeleton() {
  return (
    <ul role="status" aria-label="Loading" className="divide-y divide-hairline border-t border-hairline">
      {COMPANY_ROWS.map(([name, line, badge], i) => (
        <li key={i} className="flex items-center gap-4 px-6 py-4">
          <Skeleton className="size-[42px] shrink-0 !rounded-[26%]" />
          <div className="min-w-0 flex-1 space-y-2 py-0.5">
            <Skeleton className={clsx("h-3.5 max-w-full !rounded-full", name)} />
            <Skeleton className={clsx("h-3 max-w-full !rounded-full", line)} />
          </div>
          <Skeleton className={clsx("h-6 shrink-0 !rounded-full", badge)} />
          <ChevronRight className="size-4 text-ink-3 opacity-50" />
        </li>
      ))}
    </ul>
  );
}
