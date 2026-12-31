import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Crown, Mail, MoreHorizontal, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  IconButton,
  Input,
  Menu,
  Modal,
  PageHeader,
  Scribble,
  Select,
  Skeleton,
  SkeletonCircle,
  useConfirm,
} from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { ago, date } from "@/lib/format";

const ROLES = [
  { value: "owner", label: "Owner", description: "Everything, including team and company settings" },
  { value: "recruiter", label: "Recruiter", description: "Jobs, rounds, candidates and offers" },
  { value: "interviewer", label: "Interviewer", description: "Runs live sessions and scorecards" },
];
const ROLE_LABEL = Object.fromEntries(ROLES.map((r) => [r.value, r.label]));

function InviteModal({ open, onClose }) {
  const qc = useQueryClient();
  const user = useUser();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("recruiter");
  const [error, setError] = useState();
  const domain = user.email.split("@")[1];
  const invite = useMutation({
    mutationFn: () => api.post("/company/invites/", { email, role }),
    onSuccess: () => {
      toast.success("Invitation sent", { description: `${email} will get an email with a link to join.` });
      qc.invalidateQueries({ queryKey: ["hr", "team"] });
      setEmail("");
      setError(undefined);
      onClose();
    },
    onError: (e) =>
      e instanceof ApiError && e.fieldError("email") ? setError(e.fieldError("email")) : toast.error(errorMessage(e)),
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Invite a teammate"
      description="They'll join your company workspace."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={invite.isPending} disabled={!email.includes("@")} onClick={() => invite.mutate()}>
            Send invite
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          invite.mutate();
        }}
      >
        <Input
          label="Work email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          hint={`Usually an @${domain} address.`}
          leading={<Mail className="size-[18px]" />}
        />
        <Select label="Role" value={role} onChange={setRole} options={ROLES} />
      </form>
    </Modal>
  );
}

export default function HrTeam() {
  useTitle("Team");
  const user = useUser();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [inviting, setInviting] = useState(false);
  const isOwner = user.company?.member_role === "owner";

  const members = useQuery({ queryKey: ["hr", "team", "members"], queryFn: () => api.get("/company/members/") });
  const invites = useQuery({ queryKey: ["hr", "team", "invites"], queryFn: () => api.get("/company/invites/") });

  const onError = (e) => toast.error(errorMessage(e));
  const refresh = () => qc.invalidateQueries({ queryKey: ["hr", "team"] });
  const changeRole = useMutation({
    mutationFn: ({ id, role }) => api.patch(`/company/members/${id}/`, { role }),
    onSuccess: () => {
      toast.success("Role updated");
      refresh();
    },
    onError,
  });
  const removeMember = useMutation({
    mutationFn: (id) => api.delete(`/company/members/${id}/`),
    onSuccess: () => {
      toast.success("Removed from the team");
      refresh();
    },
    onError,
  });
  const revoke = useMutation({
    mutationFn: (id) => api.delete(`/company/invites/${id}/`),
    onSuccess: () => {
      toast.success("Invitation revoked");
      refresh();
    },
    onError,
  });

  return (
    <>
      <PageHeader
        title="Team"
        actions={
          isOwner && (
            <Button icon={<UserPlus className="size-4" />} onClick={() => setInviting(true)}>
              Invite
            </Button>
          )
        }
      />

      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Members"
            subtitle={
              members.data ? (
                `${members.data.length} ${members.data.length === 1 ? "person" : "people"}`
              ) : (
                <span aria-hidden className="skeleton inline-block h-3 w-14 align-middle !rounded-full" />
              )
            }
          />
          {members.isPending ? (
            <MembersSkeleton />
          ) : (
            <ul className="divide-y divide-hairline px-6 pb-2">
              {members.data?.map((m) => {
                const me = m.user.id === user.id;
                return (
                  <li key={m.id} className="flex items-center gap-4 py-3.5">
                    <Avatar name={m.user.full_name} src={m.user.avatar} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 truncate text-[15px] font-medium">
                        {m.user.full_name}
                        {me && <span className="text-[13px] font-normal text-ink-3">(you)</span>}
                      </div>
                      <div className="truncate text-[13px] text-ink-2">
                        {m.user.email} · joined {date(m.created_at)}
                      </div>
                    </div>
                    <Badge tone={m.role === "owner" ? "warning" : m.role === "recruiter" ? "accent" : "neutral"}>
                      {m.role === "owner" && <Crown className="size-3" />}
                      {ROLE_LABEL[m.role]}
                    </Badge>
                    {isOwner && !me && (
                      <Menu
                        trigger={(props) => (
                          <IconButton label="Member options" {...props}>
                            <MoreHorizontal className="size-5" />
                          </IconButton>
                        )}
                        items={[
                          ...ROLES.filter((r) => r.value !== m.role).map((r) => ({
                            label: `Make ${r.label.toLowerCase()}`,
                            onClick: () => changeRole.mutate({ id: m.id, role: r.value }),
                          })),
                          "divider",
                          {
                            label: "Remove from team",
                            icon: <Trash2 />,
                            danger: true,
                            onClick: async () => {
                              if (
                                await confirm({
                                  title: `Remove ${m.user.full_name}?`,
                                  body: "Their account is deactivated and they lose access immediately.",
                                  confirm: "Remove",
                                  danger: true,
                                })
                              )
                                removeMember.mutate(m.id);
                            },
                          },
                        ]}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Pending invitations" subtitle="Invitations expire after 7 days." />
          {invites.isPending ? (
            <InvitesSkeleton />
          ) : invites.data?.length ? (
            <ul className="divide-y divide-hairline px-6 pb-2">
              {invites.data.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3.5">
                  <span className="grid size-10 place-items-center rounded-full bg-fill text-ink-3">
                    <Mail className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{i.email}</div>
                    <div className="text-[13px] text-ink-2">
                      {ROLE_LABEL[i.role]} · sent {ago(i.created_at)} ·{" "}
                      {i.is_open ? `expires ${date(i.expires_at)}` : "expired"}
                    </div>
                  </div>
                  {!i.is_open && <Badge tone="warning">Expired</Badge>}
                  {isOwner && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      loading={revoke.isPending && revoke.variables === i.id}
                      onClick={() => revoke.mutate(i.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<UserPlus className="size-6" />}
              title="No pending invitations"
              body={
                isOwner
                  ? (
                      <>
                        Invite recruiters and interviewers to <Scribble>hire together</Scribble>.
                      </>
                    )
                  : "Only the company owner can invite people."
              }
              action={
                isOwner ? (
                  <Button variant="secondary" onClick={() => setInviting(true)}>
                    Invite a teammate
                  </Button>
                ) : undefined
              }
              className="!py-10"
            />
          )}
        </Card>
      </div>

      <InviteModal open={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

/* Name, email · joined, and role badge widths per placeholder member. */
const MEMBER_ROWS = [
  ["w-28", "w-64", "w-[68px]"],
  ["w-32", "w-56", "w-[92px]"],
  ["w-24", "w-60", "w-[84px]"],
];

/** Team members in outline: avatar, name, email line and the role badge, in the real row. */
function MembersSkeleton() {
  return (
    <ul role="status" aria-label="Loading" className="divide-y divide-hairline px-6 pb-2">
      {MEMBER_ROWS.map(([name, line, badge], i) => (
        <li key={i} className="flex items-center gap-4 py-3.5">
          <SkeletonCircle size={40} />
          <div className="min-w-0 flex-1 space-y-2 py-0.5">
            <Skeleton className={clsx("h-3.5 max-w-full !rounded-full", name)} />
            <Skeleton className={clsx("h-3 max-w-full !rounded-full", line)} />
          </div>
          <Skeleton className={clsx("h-6 shrink-0 !rounded-full", badge)} />
        </li>
      ))}
    </ul>
  );
}

/** An invitation in outline: the envelope, the address and its line, and the Revoke button's place. */
function InvitesSkeleton() {
  return (
    <ul role="status" aria-label="Loading" className="divide-y divide-hairline px-6 pb-2">
      <li className="flex items-center gap-4 py-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-fill text-ink-3">
          <Mail className="size-[18px] opacity-60" />
        </span>
        <div className="min-w-0 flex-1 space-y-2 py-0.5">
          <Skeleton className="h-3.5 w-52 max-w-full !rounded-full" />
          <Skeleton className="h-3 w-72 max-w-full !rounded-full" />
        </div>
        <Skeleton className="h-8 w-[76px] shrink-0 !rounded-full" />
      </li>
    </ul>
  );
}
