import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, Eye, Info, LogOut, Mail, UserX, VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { RoundIcon, useTitle } from "@/components/domain";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Input,
  Segmented,
  Textarea,
  useConfirm,
  Skeleton,
  buttonClass,
} from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { dateTime } from "@/lib/format";

const jitsiConstructor = () => window.JitsiMeetExternalAPI;

const scripts = new Map();
function loadScript(src) {
  if (!scripts.has(src)) {
    scripts.set(
      src,
      new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = src;
        el.async = true;
        el.onload = () => resolve();
        el.onerror = () => {
          scripts.delete(src);
          reject(new Error("Could not load the video service."));
        };
        document.head.appendChild(el);
      }),
    );
  }
  return scripts.get(src);
}

function VideoStage({ room, onLeave }) {
  const node = useRef(null);
  const [state, setState] = useState("loading");
  const leave = useRef(onLeave);
  leave.current = onLeave;

  useEffect(() => {
    let jitsi = null;
    let cancelled = false;
    loadScript(`https://${room.domain}/external_api.js`)
      .then(() => {
        const Jitsi = jitsiConstructor();
        if (cancelled || !node.current || !Jitsi) return;
        jitsi = new Jitsi(room.domain, {
          roomName: room.room_name,
          parentNode: node.current,
          width: "100%",
          height: "100%",
          userInfo: { displayName: room.display_name },
          configOverwrite: {
            prejoinPageEnabled: true,
            disableDeepLinking: true,
            subject: `${room.round_title} · ${room.candidate.name}`,
          },
          interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, MOBILE_APP_PROMO: false },
        });
        jitsi.addListener("readyToClose", () => leave.current());
        setState("ready");
      })
      .catch(() => !cancelled && setState("error"));
    return () => {
      cancelled = true;
      jitsi?.dispose();
    };
  }, [room.domain, room.room_name, room.display_name, room.round_title, room.candidate.name]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[24px] bg-[#111]">
      <div ref={node} className="absolute inset-0" />
      {state !== "ready" && (
        <div className="absolute inset-0 grid place-items-center text-center text-white/80">
          {state === "loading" ? (
            <Connecting />
          ) : (
            <div className="flex max-w-xs flex-col items-center gap-3">
              <VideoOff className="size-8" />
              <p>We couldn't load the video call. Check your connection, then reload.</p>
              <Button variant="secondary" onClick={() => window.location.reload()}>
                Reload
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const RECOMMENDATIONS = [
  { value: "strong_no", label: "Strong no" },
  { value: "no", label: "No" },
  { value: "yes", label: "Yes" },
  { value: "strong_yes", label: "Strong yes" },
];

function InterviewKit({ text }) {
  return (
    <div>
      <div className="text-headline">Interview kit</div>
      <div className="mt-2 rounded-2xl bg-violet-soft/60 p-4 text-[14px] leading-6 whitespace-pre-wrap">{text}</div>
    </div>
  );
}

function Scorecard({ room }) {
  const qc = useQueryClient();
  const [scores, setScores] = useState(() =>
    Object.fromEntries(
      room.rubric.map((c) => [c.name, String(room.scores.find((s) => s.name === c.name)?.score ?? "")]),
    ),
  );
  const [recommendation, setRecommendation] = useState(room.recommendation || "");
  const [feedback, setFeedback] = useState(room.feedback);
  const [errors, setErrors] = useState({});

  const submit = useMutation({
    mutationFn: () =>
      api.post(`/hr/sessions/${room.id}/scorecard/`, {
        scores: room.rubric.map((c) => ({
          name: c.name,
          score: scores[c.name] === "" ? null : Number(scores[c.name]),
        })),
        recommendation,
        feedback,
      }),
    onSuccess: () => {
      setErrors({});
      toast.success("Scorecard saved", {
        description: `${room.candidate.name}'s score counts toward this round's cutoff.`,
      });
      qc.invalidateQueries({ queryKey: ["hr"] });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.errors.scores && typeof e.errors.scores === "object") {
        const raw = e.errors.scores;
        setErrors(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
      }
      toast.error(errorMessage(e));
    },
  });

  const total = room.rubric.reduce((sum, c) => sum + (Number(scores[c.name]) || 0), 0);
  const max = room.rubric.reduce((sum, c) => sum + c.max, 0);

  return (
    <div className="space-y-4">
      {room.rubric.map((c) => (
        <Input
          key={c.name}
          label={`${c.name} (out of ${c.max})`}
          type="number"
          min={0}
          max={c.max}
          step="0.5"
          inputMode="decimal"
          value={scores[c.name]}
          error={errors[c.name]}
          onChange={(e) => setScores((s) => ({ ...s, [c.name]: e.target.value }))}
        />
      ))}
      <div>
        <div className="mb-2 text-[13px] font-medium text-ink-2">Recommendation</div>
        <Segmented
          size="sm"
          value={recommendation}
          onChange={setRecommendation}
          options={RECOMMENDATIONS.map((r) => ({ value: r.value, label: r.label }))}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
        />
        {errors.recommendation && <p className="mt-1.5 px-1 text-[12px] text-danger">{errors.recommendation}</p>}
      </div>
      <Textarea
        label="Feedback for the hiring team"
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        minRows={4}
      />
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[14px] text-ink-2">
          Total <b className="tabular-nums text-ink">{total}</b> / {max}
        </span>
        <Button loading={submit.isPending} onClick={() => submit.mutate()}>
          {room.status === "completed" ? "Update scorecard" : "Submit scorecard"}
        </Button>
      </div>
    </div>
  );
}

export default function HrSessionRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [panel, setPanel] = useState("task");
  const {
    data: room,
    isPending,
    error,
  } = useQuery({
    queryKey: ["hr", "session-room", id],
    queryFn: () => api.get(`/hr/sessions/${id}/room/`),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  useTitle(room ? `${room.round_title} · ${room.candidate.name}` : "Live session");

  const refresh = () => qc.invalidateQueries({ queryKey: ["hr", "session-room", id] });
  const reveal = useMutation({
    mutationFn: () => api.post(`/hr/sessions/${id}/reveal/`),
    onSuccess: () => {
      toast.success("Task shown to the candidate");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const noShow = useMutation({
    mutationFn: () => api.post(`/hr/sessions/${id}/no_show/`),
    onSuccess: () => {
      toast.success("Marked as no-show");
      qc.invalidateQueries({ queryKey: ["hr"] });
      navigate("/hr/sessions");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isPending) return <SessionRoomSkeleton />;
  if (error || !room) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          title="Session not found"
          body={errorMessage(error)}
          action={
            <Link to="/hr/sessions" className="text-accent">
              Back to sessions
            </Link>
          }
        />
      </div>
    );
  }

  const leave = () => navigate("/hr/sessions");
  const practical = room.round_type === "live_practical";

  return (
    <div className="flex h-dvh flex-col bg-canvas lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col p-3 lg:p-4 lg:pr-2">
        <div className="mb-3 flex items-center gap-3 px-1">
          <button
            type="button"
            onClick={leave}
            className="grid size-9 place-items-center rounded-full hover:bg-fill"
            aria-label="Back to sessions"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold">
              {room.round_title} · {room.candidate.name}
            </div>
            <div className="truncate text-[12px] text-ink-2">
              {dateTime(room.scheduled_at)} · {room.duration_minutes} min · {room.job_title}
            </div>
          </div>
          <Button variant="secondary" size="sm" icon={<LogOut className="size-4" />} onClick={leave}>
            Leave
          </Button>
        </div>
        <div className="min-h-[320px] flex-1">
          <VideoStage room={room} onLeave={leave} />
        </div>
      </div>

      <aside className="flex max-h-[55vh] w-full flex-col border-t border-hairline bg-surface lg:max-h-none lg:w-[400px] lg:border-l lg:border-t-0">
        <div className="border-b border-hairline p-5">
          <div className="flex items-center gap-3">
            <Avatar name={room.candidate.name} src={room.candidate.avatar} size={44} />
            <div className="min-w-0 flex-1">
              <Link
                to={`/hr/applications/${room.application}`}
                className="block truncate text-[16px] font-semibold hover:underline"
              >
                {room.candidate.name}
              </Link>
              <a
                href={`mailto:${room.candidate.email}`}
                className="flex items-center gap-1 truncate text-[13px] text-ink-2"
              >
                <Mail className="size-3.5" />
                {room.candidate.email}
              </a>
            </div>
            <RoundIcon type={room.round_type} />
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-accent-soft px-3 py-2.5 text-[13px] text-accent">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>
              Join first to host the call.{" "}
              {practical ? "Ask them to share their whole screen while they work." : "Score as you go."}
            </span>
          </div>
          <div className="mt-4">
            <Segmented
              value={panel}
              onChange={setPanel}
              className="w-full [&>button]:flex-1 [&>button]:justify-center"
              options={[
                { value: "task", label: practical ? "Task" : "Guide" },
                { value: "score", label: "Scorecard" },
              ]}
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 scrollbar-thin">
          {panel === "task" ? (
            <div className="space-y-4">
              {!practical && room.interviewer_guide && <InterviewKit text={room.interviewer_guide} />}
              {(practical || room.task_brief) && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-headline">{practical ? "Task" : "Brief"}</div>
                    <Badge tone={room.task_revealed ? "success" : "neutral"} dot>
                      {room.task_revealed ? "Visible to candidate" : "Hidden from candidate"}
                    </Badge>
                  </div>
                  {room.task_brief ? (
                    <div className="rounded-2xl bg-fill/60 p-4 text-[14px] leading-6 whitespace-pre-wrap">
                      {room.task_brief}
                    </div>
                  ) : (
                    <p className="text-[14px] text-ink-3">No task was added when this session was scheduled.</p>
                  )}
                </>
              )}
              {!practical && !room.interviewer_guide && !room.task_brief && (
                <p className="text-[14px] text-ink-3">
                  This round has no interview kit yet. Add one in the round's settings.
                </p>
              )}
              {room.task_brief && !room.task_revealed && (
                <Button
                  className="w-full"
                  icon={<Eye className="size-4" />}
                  loading={reveal.isPending}
                  onClick={async () => {
                    if (
                      await confirm({
                        title: "Show the task now?",
                        body: "The candidate sees it immediately on their screen. This can't be undone.",
                        confirm: "Reveal task",
                      })
                    )
                      reveal.mutate();
                  }}
                >
                  Reveal to candidate
                </Button>
              )}
              {practical && room.interviewer_guide && <InterviewKit text={room.interviewer_guide} />}
              {room.recording_consent && (
                <p className="text-[13px] text-ink-2">The candidate agreed to this session being recorded.</p>
              )}
            </div>
          ) : (
            <Scorecard room={room} />
          )}
        </div>

        <div className={clsx("border-t border-hairline p-4", room.status !== "scheduled" && "hidden")}>
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-danger"
            icon={<UserX className="size-4" />}
            loading={noShow.isPending}
            onClick={async () => {
              if (
                await confirm({
                  title: `Mark ${room.candidate.name} as a no-show?`,
                  body: "They'll be recorded as absent for this round and won't qualify.",
                  confirm: "Mark no-show",
                  danger: true,
                })
              )
                noShow.mutate();
            }}
          >
            Candidate didn't show up
          </Button>
        </div>
      </aside>
    </div>
  );
}

/*
 * The call's stage is always dark, whatever the app's appearance, so its placeholder carries its own light-on-dark
 * skeleton and shimmer colours.
 */
const ON_DARK = {
  "--skeleton": "rgb(255 255 255 / 0.08)",
  "--skeleton-sheen": "rgb(255 255 255 / 0.1)",
  "--ink": "rgb(255 255 255 / 0.95)",
  "--ink-2": "rgb(255 255 255 / 0.7)",
  "--ink-3": "rgb(255 255 255 / 0.4)",
};

/** The call warming up: where the other person's tile will be, and a quiet line saying what's happening. */
function Connecting() {
  return (
    <div role="status" className="flex flex-col items-center gap-5" style={ON_DARK}>
      <Skeleton className="size-24 !rounded-full" />
      <Skeleton className="h-3.5 w-32 !rounded-full" />
      <span className="text-shimmer text-[15px] font-medium">Connecting to the call</span>
    </div>
  );
}

/** The room before it arrives: the real Leave button and panel switch, the call connecting, and the candidate shimmering. */
function SessionRoomSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex h-dvh flex-col bg-canvas lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col p-3 lg:p-4 lg:pr-2">
        <div className="mb-3 flex items-center gap-3 px-1">
          <Skeleton className="size-9 shrink-0 !rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-56 max-w-full !rounded-full" />
            <Skeleton className="h-3 w-40 max-w-full !rounded-full" />
          </div>
          <span aria-hidden className={buttonClass("secondary", "sm")}>
            <LogOut className="size-4" />
            Leave
          </span>
        </div>
        <div className="relative min-h-[320px] flex-1 overflow-hidden rounded-[24px] bg-[#111]">
          <div className="absolute inset-0 grid place-items-center">
            <Connecting />
          </div>
        </div>
      </div>
      <aside className="flex max-h-[55vh] w-full flex-col border-t border-hairline bg-surface lg:max-h-none lg:w-[400px] lg:border-t-0 lg:border-l">
        <div className="border-b border-hairline p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 !rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-36 !rounded-full" />
              <Skeleton className="h-3 w-48 max-w-full !rounded-full" />
            </div>
          </div>
          <div className="mt-4">
            <Segmented
              value="task"
              onChange={() => {}}
              className="w-full [&>button]:flex-1 [&>button]:justify-center"
              options={[
                { value: "task", label: <Skeleton className="h-3 w-10 !rounded-full" /> },
                { value: "score", label: "Scorecard" },
              ]}
            />
          </div>
        </div>
        <div className="space-y-4 p-5">
          <Skeleton className="h-4 w-16 !rounded-full" />
          <Skeleton className="h-28 !rounded-2xl" />
          <Skeleton className="h-10 w-full !rounded-full" />
        </div>
      </aside>
    </div>
  );
}
