import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Users as UsersIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import { Pager } from "@/components/site/Pager";
import { Table, TableSkeleton, Td } from "@/components/site/Table";
import { Avatar, Badge, Button, Card, EmptyState, SearchField, PageHeader, Segmented, useConfirm } from "@/components/ui";
import { api, errorMessage, qs } from "@/lib/api";
import { ago, date } from "@/lib/format";

const ROLE_LABEL = { candidate: "Candidate", hr: "Recruiter", super_admin: "Super Admin" };
const ROLE_TONE = { candidate: "accent", hr: "violet", super_admin: "neutral" };

const HEAD = ["Person", "Role", "Company", "Joined", "Last seen", ""];
const SKELETON = [
  { kind: "person", avatar: 36, w: ["w-28", "w-32", "w-24", "w-36"], w2: ["w-44", "w-40", "w-48", "w-36"] },
  { kind: "pill", w: ["w-[84px]", "w-[92px]"] },
  { kind: "text", w: ["w-24", "w-4", "w-28", "w-20"] },
  { kind: "text", w: "w-20" },
  { kind: "text", w: ["w-16", "w-20", "w-12"] },
  { kind: "button", w: "w-[98px]" },
];

export default function AdminUsers() {
  useTitle("Users");
  const [role, setRole] = useState("all");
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
    queryKey: ["admin", "users", role, search, page],
    queryFn: () =>
      api.get(
        `/admin/users/${qs({ role: role === "all" ? undefined : role, search, page, ordering: "-date_joined" })}`,
      ),
    placeholderData: keepPreviousData,
  });

  const toggle = useMutation({
    mutationFn: (id) => api.post(`/admin/users/${id}/toggle_active/`),
    onSuccess: (u) => {
      toast.success(u.is_active ? `${u.full_name} can sign in again` : `${u.full_name} has been deactivated`);
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const onToggle = async (u) => {
    const ok = await confirm({
      title: u.is_active ? `Deactivate ${u.full_name}?` : `Reactivate ${u.full_name}?`,
      body: u.is_active
        ? "They won't be able to sign in until you reactivate them."
        : "They'll be able to sign in again.",
      confirm: u.is_active ? "Deactivate" : "Reactivate",
      danger: u.is_active,
    });
    if (ok) toggle.mutate(u.id);
  };

  const rows = query.data?.results ?? [];
  return (
    <div>
      <PageHeader title="Users" />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-4">
          <Segmented
            value={role}
            onChange={(v) => {
              setRole(v);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All" },
              { value: "candidate", label: "Candidates" },
              { value: "hr", label: "Recruiters" },
              { value: "super_admin", label: "Admins" },
            ]}
          />
          <SearchField value={text} onChange={setText} placeholder="Search name or email" className="w-full sm:w-72" />
        </div>
        {query.isPending ? (
          <TableSkeleton head={HEAD} cols={SKELETON} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<UsersIcon className="size-6" />}
            title="No users found"
            body="Try a different filter or search."
          />
        ) : (
          <>
            <Table head={HEAD}>
              {rows.map((u) => (
                <tr key={u.id} className={u.is_active ? "" : "opacity-60"}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.full_name || u.email} size={36} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate font-medium">
                          {u.full_name || "—"}
                          {u.is_email_verified && (
                            <BadgeCheck className="size-3.5 shrink-0 text-accent" aria-label="Email confirmed" />
                          )}
                        </div>
                        <div className="truncate text-[13px] text-ink-2">{u.email}</div>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={ROLE_TONE[u.role] ?? "neutral"}>{ROLE_LABEL[u.role] ?? u.role}</Badge>
                  </Td>
                  <Td className="text-ink-2">{u.organisation ?? "—"}</Td>
                  <Td className="text-ink-2">{date(u.date_joined)}</Td>
                  <Td className="text-ink-2">{u.last_login ? ago(u.last_login) : "Never"}</Td>
                  <Td>
                    {u.role !== "super_admin" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className={u.is_active ? "text-ink-2 hover:!bg-danger-soft hover:text-danger" : undefined}
                        onClick={() => onToggle(u)}
                        loading={toggle.isPending && toggle.variables === u.id}
                      >
                        {u.is_active ? "Deactivate" : "Reactivate"}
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
