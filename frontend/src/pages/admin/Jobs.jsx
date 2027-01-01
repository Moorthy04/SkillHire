import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import { Pager } from "@/components/site/Pager";
import { Table, TableSkeleton, Td } from "@/components/site/Table";
import { Badge, Button, Card, EmptyState, Marker, PageHeader, SearchField, Segmented, useConfirm } from "@/components/ui";
import { api, errorMessage, qs } from "@/lib/api";
import { date, spell } from "@/lib/format";

const STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Live", tone: "success" },
  closed: { label: "Closed", tone: "danger" },
};

const HEAD = ["Job", "Status", "Published", "Deadline", "Applicants", ""];
const SKELETON = [
  { kind: "person", w: ["w-44", "w-36", "w-52", "w-40"], w2: ["w-24", "w-28", "w-20", "w-32"] },
  { kind: "pill", w: "w-[64px]" },
  { kind: "text", w: "w-20" },
  { kind: "text", w: "w-20" },
  { kind: "text", w: ["w-4", "w-6"] },
  { kind: "button", w: "w-[104px]" },
];

export default function AdminJobs() {
  useTitle("Jobs");
  const [status, setStatus] = useState("published");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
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
    queryKey: ["admin", "jobs", status, search, page],
    queryFn: () => api.get(`/admin/jobs/${qs({ status: status === "all" ? undefined : status, search, page })}`),
    placeholderData: keepPreviousData,
  });

  const takeDown = useMutation({
    mutationFn: (id) => api.post(`/admin/jobs/${id}/take_down/`),
    onSuccess: (j) => {
      toast.success(`${j.title} was taken down`);
      qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const onTakeDown = async (j) => {
    const ok = await confirm({
      title: `Take down "${j.title}"?`,
      body: `It closes immediately and stops accepting applications from candidates.`,
      confirm: "Take down",
      danger: true,
    });
    if (ok) takeDown.mutate(j.id);
  };

  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get("/admin/stats/") });
  const counts = stats.data?.jobs;
  const live = counts?.published ?? 0;
  const total = counts && Object.values(counts).reduce((a, b) => a + b, 0);

  const rows = query.data?.results ?? [];
  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle={
          stats.isPending ? (
            <span aria-hidden className="skeleton inline-block h-4 w-80 max-w-full align-middle !rounded-full" />
          ) : live ? (
            <>
              <Marker>
                {spell(live)} {live === 1 ? "job is" : "jobs are"} live
              </Marker>{" "}
              and taking applications.
            </>
          ) : (
            "No job is taking applications right now."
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
              { value: "published", label: "Live", count: counts && live },
              { value: "draft", label: "Drafts", count: counts && (counts.draft ?? 0) },
              { value: "closed", label: "Closed", count: counts && (counts.closed ?? 0) },
              { value: "all", label: "All", count: total },
            ]}
          />
          <SearchField value={text} onChange={setText} placeholder="Search title or company" className="w-full sm:w-72" />
        </div>
        {query.isPending ? (
          <TableSkeleton head={HEAD} cols={SKELETON} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="size-6" />}
            title={search ? "No jobs match" : "No jobs here"}
            body={search ? "Try a different title or company." : "Try another filter."}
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
          <>
            <Table head={HEAD}>
              {rows.map((j) => (
                <tr key={j.id}>
                  <Td>
                    {j.status === "published" ? (
                      <Link
                        to={`/jobs/${j.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-medium hover:text-accent"
                      >
                        {j.title} <ExternalLink className="size-3.5 shrink-0 text-ink-3" />
                      </Link>
                    ) : (
                      <span className="font-medium">{j.title}</span>
                    )}
                    <div className="text-[13px] text-ink-2">{j.company}</div>
                  </Td>
                  <Td>
                    <Badge tone={STATUS[j.status].tone} dot>
                      {STATUS[j.status].label}
                    </Badge>
                  </Td>
                  <Td className="text-ink-2">{j.published_at ? date(j.published_at) : "—"}</Td>
                  <Td className="text-ink-2">{date(j.deadline)}</Td>
                  <Td className="tabular-nums">{j.applicants}</Td>
                  <Td>
                    {j.status === "published" && (
                      <Button
                        size="sm"
                        variant="danger-soft"
                        onClick={() => onTakeDown(j)}
                        loading={takeDown.isPending && takeDown.variables === j.id}
                      >
                        Take down
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
            <Pager count={query.data?.count ?? 0} page={page} onPage={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
