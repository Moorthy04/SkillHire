import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, CalendarPlus, MoreHorizontal, UserX, Video, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  Menu,
  Modal,
  Select,
  Skeleton,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { dateTime, fromLocalInput, plural, toLocalInput } from "@/lib/format";

const SESSION_TONE = { scheduled: "accent", completed: "success", no_show: "danger", cancelled: "neutral" };
const SESSION_LABEL = { scheduled: "Scheduled", completed: "Scored", no_show: "No-show", cancelled: "Cancelled" };
const RECOMMENDATION = { strong_yes: "Strong yes", yes: "Yes", no: "No", strong_no: "Strong no" };

export function useMembers() {
  return useQuery({ queryKey: ["hr", "members"], queryFn: () => api.get("/company/members/"), staleTime: 60_000 });
}

export function SessionsPanel({ round, waiting, target, setTarget }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const open = round.status === "open";
  const sessions = useQuery({
    queryKey: ["hr", "sessions", { round: round.id }],
    queryFn: () => api.get(`/hr/sessions/?round=${round.id}&page_size=200`),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["hr", "sessions"] });
    qc.invalidateQueries({ queryKey: ["hr", "ranking", round.id] });
  };
  const act = useMutation({
    mutationFn: ({ id, action }) => api.post(`/hr/sessions/${id}/${action}/`),
    onSuccess: (_, v) => {
      toast.success(v.action === "cancel" ? "Session cancelled — the candidate was told" : "Marked as a no-show");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const list = sessions.data?.results ?? [];
  return (
    <Card className="mb-8 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-4">
        <div>
          <h2 className="text-title-3">Sessions</h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {waiting.length
              ? `${plural(waiting.length, "candidate")} still need a time.`
              : "Everyone in this round has a session."}
          </p>
        </div>
        {open && waiting.length > 0 && (
          <Button icon={<CalendarPlus className="size-4" />} onClick={() => setTarget({ mode: "bulk" })}>
            Schedule {waiting.length > 1 ? "all" : ""} back-to-back
          </Button>
        )}
      </div>
      {sessions.isPending ? (
        <ul role="status" aria-label="Loading" className="divide-y divide-hairline border-t border-hairline">
          {[
            ["w-32", "w-56"],
            ["w-28", "w-48"],
            ["w-36", "w-52"],
          ].map(([name, meta], i) => (
            <li key={i} className="flex flex-wrap items-center gap-4 px-6 py-3.5">
              <Skeleton className="size-9 shrink-0 !rounded-full" />
              <div className="min-w-40 flex-1">
                <div className="flex h-[22px] items-center">
                  <Skeleton className={`h-3.5 ${name} !rounded-full`} />
                </div>
                <div className="flex h-[18px] items-center">
                  <Skeleton className={`h-3 ${meta} max-w-full !rounded-full`} />
                </div>
              </div>
              <Skeleton className="h-6 w-20 !rounded-full" />
              {open && (
                <>
                  <Skeleton className="h-8 w-[108px] !rounded-full" />
                  <Skeleton className="size-8 !rounded-full" />
                </>
              )}
            </li>
          ))}
        </ul>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="size-6" />}
          title="No sessions yet"
          body="Schedule everyone back-to-back in one go, or one candidate at a time from the list below."
          className="!py-10"
        />
      ) : (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {list.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-4 px-6 py-3.5">
              <Avatar name={s.candidate.name} src={s.candidate.avatar} size={36} />
              <div className="min-w-40 flex-1">
                <div className="truncate text-[15px] font-medium">{s.candidate.name}</div>
                <div className="text-[13px] text-ink-2">
                  {dateTime(s.scheduled_at)} · {s.duration_minutes} min
                  {s.interviewer_name && ` · with ${s.interviewer_name}`}
                </div>
              </div>
              {s.status === "completed" && s.total_score !== null && (
                <span className="text-[14px] tabular-nums">
                  {Number(s.total_score)}/{Number(s.max_score)}
                  {s.recommendation && (
                    <span className="ml-2 text-[13px] text-ink-2">{RECOMMENDATION[s.recommendation]}</span>
                  )}
                </span>
              )}
              <Badge tone={SESSION_TONE[s.status]}>{SESSION_LABEL[s.status]}</Badge>
              {open && s.status === "scheduled" && (
                <Button
                  size="sm"
                  icon={<Video className="size-3.5" />}
                  onClick={() => navigate(`/hr/sessions/${s.id}/room`)}
                >
                  Join & score
                </Button>
              )}
              {open && s.status === "scheduled" && (
                <Menu
                  trigger={(p) => (
                    <IconButton label="Session actions" size="sm" {...p}>
                      <MoreHorizontal className="size-4" />
                    </IconButton>
                  )}
                  items={[
                    {
                      label: "Reschedule",
                      icon: <CalendarClock />,
                      onClick: () => setTarget({ mode: "reschedule", session: s }),
                    },
                    {
                      label: "Mark as no-show",
                      icon: <UserX />,
                      onClick: async () => {
                        if (
                          await confirm({
                            title: `Mark ${s.candidate.name} as a no-show?`,
                            body: "They'll be treated as absent when you finalise this round.",
                            confirm: "Mark no-show",
                          })
                        )
                          act.mutate({ id: s.id, action: "no_show" });
                      },
                    },
                    {
                      label: "Cancel session",
                      icon: <XCircle />,
                      danger: true,
                      onClick: async () => {
                        if (
                          await confirm({
                            title: "Cancel this session?",
                            body: "The candidate is notified and goes back to waiting for a time.",
                            confirm: "Cancel session",
                            danger: true,
                          })
                        )
                          act.mutate({ id: s.id, action: "cancel" });
                      },
                    },
                  ]}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <ScheduleModal
        round={round}
        target={target}
        waitingCount={waiting.length}
        onClose={() => setTarget(null)}
        onDone={refresh}
      />
    </Card>
  );
}

function ScheduleModal({ round, target, waitingCount, onClose, onDone }) {
  const user = useUser();
  const members = useMembers();
  const [start, setStart] = useState("");
  const [duration, setDuration] = useState("45");
  const [gap, setGap] = useState("15");
  const [interviewer, setInterviewer] = useState(null);
  const [brief, setBrief] = useState("");

  useEffect(() => {
    if (!target) return;
    if (target.mode === "reschedule") {
      setStart(toLocalInput(target.session.scheduled_at));
      return;
    }
    const d = new Date(Date.now() + 86_400_000);
    d.setHours(10, 0, 0, 0);
    setStart(toLocalInput(d.toISOString()));
    setInterviewer(user.id);
  }, [target, user.id]);

  const practical = round.round_type === "live_practical";
  const save = useMutation({
    mutationFn: async () => {
      if (!target) return;
      const scheduled_at = fromLocalInput(start);
      if (target.mode === "reschedule") return api.patch(`/hr/sessions/${target.session.id}/`, { scheduled_at });
      const common = { round: round.id, duration_minutes: Number(duration) || 45, interviewer, task_brief: brief };
      if (target.mode === "bulk")
        return api.post("/hr/sessions/bulk/", { ...common, start_at: scheduled_at, gap_minutes: Number(gap) || 0 });
      return api.post("/hr/sessions/", { ...common, application: target.row.application_id, scheduled_at });
    },
    onSuccess: () => {
      toast.success(
        target?.mode === "reschedule"
          ? "Session moved — the candidate was told"
          : "Scheduled — candidates were notified",
      );
      onDone();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const count = target?.mode === "bulk" ? waitingCount : 1;
  const endsAt =
    start && count
      ? new Date(
          new Date(start).getTime() + (count * (Number(duration) || 0) + (count - 1) * (Number(gap) || 0)) * 60_000,
        )
      : null;
  const title = !target
    ? ""
    : target.mode === "reschedule"
      ? `Reschedule ${target.session.candidate.name}`
      : target.mode === "single"
        ? `Schedule ${target.row.candidate.name}`
        : `Schedule ${plural(waitingCount, "session")}`;

  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title={title}
      description={
        target?.mode === "bulk"
          ? "Sessions run back-to-back from the start time. Each candidate gets an email and a calendar-ready time."
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutate()}>
            {target?.mode === "reschedule" ? "Move session" : "Schedule"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={target?.mode === "bulk" ? "First session starts" : "Starts at"}
          type="datetime-local"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          containerClassName="sm:col-span-2"
        />
        {target?.mode !== "reschedule" && (
          <>
            <Input
              label="Duration (minutes)"
              type="number"
              min={10}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
            {target?.mode === "bulk" ? (
              <Input
                label="Break between (minutes)"
                type="number"
                min={0}
                value={gap}
                onChange={(e) => setGap(e.target.value)}
              />
            ) : (
              <span className="hidden sm:block" />
            )}
            <Select
              label="Interviewer"
              value={interviewer}
              onChange={setInterviewer}
              options={(members.data ?? []).map((m) => ({
                value: m.user.id,
                label: m.user.full_name || m.user.email,
                description: m.role,
              }))}
              className="sm:col-span-2"
            />
            {practical && (
              <Textarea
                label="Task brief"
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                minRows={4}
                containerClassName="sm:col-span-2"
                hint="Hidden from the candidate until you reveal it during the session."
              />
            )}
          </>
        )}
      </div>
      {target?.mode === "bulk" && endsAt && (
        <p className="mt-4 rounded-2xl bg-fill/60 p-4 text-[14px] text-ink-2">
          {plural(count, "session")}, finishing around <b className="text-ink">{dateTime(endsAt)}</b>.
        </p>
      )}
    </Modal>
  );
}
