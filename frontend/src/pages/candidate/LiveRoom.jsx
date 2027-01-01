import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  LogOut,
  Mic,
  MonitorUp,
  UserRound,
  Video,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { stopMedia, useMicLevel } from "@/components/candidate/proctoring";
import { useTitle } from "@/components/domain";
import { FocusHeader } from "@/components/layout/FocusHeader";
import { Badge, Button, Card, Checkbox, EmptyState, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { ago, dateTime, roundTypeIfNew } from "@/lib/format";

const scriptCache = new Map();

function loadJitsi(domain) {
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  if (!scriptCache.has(domain)) {
    scriptCache.set(
      domain,
      new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `https://${domain}/external_api.js`;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => {
          scriptCache.delete(domain);
          reject(new Error("Couldn't load the video call."));
        };
        document.head.appendChild(script);
      }),
    );
  }
  return scriptCache.get(domain);
}

function DeviceCheck() {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState(false);
  const video = useRef(null);
  const level = useMicLevel(stream);

  useEffect(() => {
    let live = null;
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((s) => {
        live = s;
        setStream(s);
      })
      .catch(() => setError(true));
    return () => stopMedia(live);
  }, []);
  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream]);

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-black">
        <video ref={video} autoPlay muted playsInline className="size-full -scale-x-100 object-cover" />
        {!stream && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-[13px] text-white/70">
            {error ? "Allow camera and microphone access in your browser to be seen and heard." : "Starting camera…"}
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[13px] text-ink-2">
        <span className="flex items-center gap-1.5">
          <Camera className="size-3.5" />
          {stream ? "Camera ready" : "No camera"}
        </span>
        <span className="flex flex-1 items-center gap-2">
          <Mic className="size-3.5 shrink-0" />
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill">
            <span
              className="block h-full rounded-full bg-success transition-[width] duration-100"
              style={{ width: `${Math.round(level * 100)}%` }}
            />
          </span>
        </span>
      </div>
    </div>
  );
}

function TaskPanel({ session }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 text-headline">
        <ClipboardList className="size-4 text-accent" />
        Your task
      </h3>
      <AnimatePresence mode="wait">
        {session.task_revealed && session.task_brief ? (
          <motion.div
            key="task"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 whitespace-pre-wrap rounded-2xl bg-accent-soft p-4 text-[14px] leading-[1.6] text-ink"
          >
            {session.task_brief}
          </motion.div>
        ) : (
          <motion.p
            key="wait"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-2 text-[14px] text-ink-2"
          >
            {session.round.round_type === "live_practical"
              ? "Your interviewer will reveal the task here when you begin."
              : "Your interviewer may share a problem here during the conversation."}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CandidateLiveRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const container = useRef(null);
  const jitsi = useRef(null);

  const query = useQuery({
    queryKey: ["candidate", "session", Number(id)],
    queryFn: () => api.get(`/sessions/${id}/`),
    refetchInterval: 10_000,
  });
  const session = query.data;
  useTitle(session ? session.round.title : "Live session");

  const consent = useMutation({
    mutationFn: (value) => api.post(`/sessions/${id}/consent/`, { recording_consent: value }),
    onSuccess: (res) =>
      qc.setQueryData(
        ["candidate", "session", Number(id)],
        (s) => s && { ...s, recording_consent: res.recording_consent },
      ),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const leave = () => {
    jitsi.current?.dispose();
    jitsi.current = null;
    setJoined(false);
    navigate(session ? `/applications/${session.application}` : "/applications");
  };

  useEffect(() => () => jitsi.current?.dispose(), []);
  const onReadyToClose = useEffectEvent(() => leave());

  const join = async () => {
    if (!session?.domain || !session.room_name) return;
    setConnecting(true);
    try {
      await loadJitsi(session.domain);
      setJoined(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't start the call.");
    } finally {
      setConnecting(false);
    }
  };

  // Mount the call once the room's container is on screen.
  useEffect(() => {
    if (
      !joined ||
      !session?.domain ||
      !session.room_name ||
      !container.current ||
      jitsi.current ||
      !window.JitsiMeetExternalAPI
    )
      return;
    const meet = new window.JitsiMeetExternalAPI(session.domain, {
      roomName: session.room_name,
      parentNode: container.current,
      width: "100%",
      height: "100%",
      userInfo: { displayName: session.display_name },
      configOverwrite: {
        prejoinPageEnabled: false,
        disableDeepLinking: true,
        startWithAudioMuted: false,
        startWithVideoMuted: false,
      },
      interfaceConfigOverwrite: { MOBILE_APP_PROMO: false, SHOW_JITSI_WATERMARK: false },
    });
    meet.addListener("readyToClose", () => onReadyToClose());
    jitsi.current = meet;
  }, [joined, session?.domain, session?.room_name, session?.display_name]);

  if (query.isPending) return <LobbySkeleton />;
  if (!session) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          title="Session not found"
          action={<Button onClick={() => navigate("/applications")}>Back to applications</Button>}
        />
      </div>
    );
  }

  const practical = session.round.round_type === "live_practical";
  const start = new Date(session.scheduled_at).getTime();
  const over = session.status !== "scheduled";

  if (joined) {
    return (
      <div className="flex h-dvh flex-col bg-black lg:flex-row">
        <div ref={container} className="min-h-0 flex-1" />
        <aside className="flex w-full shrink-0 flex-col gap-6 overflow-y-auto bg-canvas p-6 scrollbar-thin lg:w-[380px]">
          <div>
            <div className="text-[13px] text-ink-2">
              {session.company_name} · {session.job_title}
            </div>
            <div className="text-title-3 mt-0.5">{session.round.title}</div>
          </div>
          {practical && (
            <Card className="p-5">
              <div className="text-headline flex items-center gap-2">
                <MonitorUp className="size-4 text-accent" />
                Share your screen
              </div>
              <p className="mt-1.5 text-[13px] text-ink-2">
                Share your <b className="text-ink">entire screen</b>, not just a window, then code in your own editor.
              </p>
              <Button
                className="mt-4 w-full"
                onClick={() => jitsi.current?.executeCommand("toggleShareScreen")}
                icon={<MonitorUp className="size-4" />}
              >
                Start screen share
              </Button>
            </Card>
          )}
          <TaskPanel session={session} />
          <div>
            <h3 className="flex items-center gap-2 text-headline">
              <Lightbulb className="size-4 text-warning" />
              Tips
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[13px] text-ink-2">
              <li>Think out loud — interviewers want to hear how you reason.</li>
              <li>Ask clarifying questions before you start.</li>
              {practical && <li>Run your code often and talk through the output.</li>}
              <li>Keep your camera on for the whole session.</li>
            </ul>
          </div>
          <Button variant="danger-soft" className="mt-auto" icon={<LogOut className="size-4" />} onClick={leave}>
            Leave session
          </Button>
        </aside>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <FocusHeader
        icon={<Video className="text-accent" />}
        label="Live session"
        exitTo={`/applications/${session.application}`}
      />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_400px]">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="text-[14px] text-ink-2">
            {session.company_name} · {session.job_title}
          </div>
          <h1 className="text-title-1 mt-1">{session.round.title}</h1>
          <div className="mt-4 flex flex-wrap gap-2">
            {roundTypeIfNew(session.round) && <Badge tone="accent">{roundTypeIfNew(session.round)}</Badge>}
            <Badge>
              <CalendarClock className="size-3" />
              {dateTime(session.scheduled_at)} · {session.duration_minutes} min
            </Badge>
            {session.interviewer && (
              <Badge>
                <UserRound className="size-3" />
                {session.interviewer}
              </Badge>
            )}
          </div>

          <Card className="mt-8 p-6">
            <h2 className="text-headline">What to expect</h2>
            <p className="mt-2 text-[15px] text-ink-2">
              {practical
                ? "You'll join a video call and share your entire screen. The interviewer reveals a task, and you solve it live in your own editor while explaining your thinking."
                : "A face-to-face conversation over video with the hiring team about your experience, skills and the role."}
            </p>
            {session.round.instructions && (
              <p className="mt-3 whitespace-pre-line text-[15px] text-ink-2">{session.round.instructions}</p>
            )}
          </Card>
          <Card className="mt-6 p-6">
            <h2 className="text-headline">Before you join</h2>
            <ul className="mt-3 space-y-2 text-[14px] text-ink-2">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                Use a laptop or desktop with Chrome, Edge or Firefox.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                Sit somewhere quiet with good light on your face.
              </li>
              {practical && (
                <li className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  Have your code editor and tools open and ready.
                </li>
              )}
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                Close other apps and silence notifications.
              </li>
            </ul>
          </Card>
        </motion.div>

        <motion.aside
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="space-y-4"
        >
          <Card className="p-5">
            {over ? (
              <div className="py-6 text-center">
                <h2 className="text-title-3">This session has ended</h2>
                <p className="mt-1 text-[14px] text-ink-2">Results are shared after the round closes.</p>
              </div>
            ) : (
              <>
                <DeviceCheck />
                <Checkbox
                  className="mt-5"
                  checked={session.recording_consent}
                  onChange={(v) => consent.mutate(v)}
                  label="I agree to this session being recorded"
                  description="Optional. Recordings are only used by the hiring team to review the session."
                />
                <Button
                  size="lg"
                  className="mt-5 w-full"
                  disabled={!session.can_join}
                  loading={connecting}
                  onClick={join}
                >
                  {session.can_join ? "Join session" : "Not open yet"}
                </Button>
                <p className={clsx("mt-3 text-center text-[13px]", session.can_join ? "text-success" : "text-ink-2")}>
                  {session.can_join
                    ? "Your room is open."
                    : Date.now() < start
                      ? `Opens 10 minutes before the start — ${ago(new Date(start - 10 * 60_000).toISOString())}.`
                      : "This session's join window has closed."}
                </p>
              </>
            )}
          </Card>
        </motion.aside>
      </div>
    </div>
  );
}

/** One line of text as a placeholder: a box the height of the real line, a bar the height of its letters. */
function Line({ box, bar, className }) {
  return (
    <div className={clsx("flex items-center", box)}>
      <Skeleton className={clsx("max-w-full !rounded-full", bar, className)} />
    </div>
  );
}

/** "Before you join" items that every session shares, so the lobby can show them before the session loads. */
const ALWAYS = [
  "Use a laptop or desktop with Chrome, Edge or Firefox.",
  "Sit somewhere quiet with good light on your face.",
  "Close other apps and silence notifications.",
];

/**
 * The lobby before the session loads, in the page's own wrappers. Headings, the checklist, the camera labels and
 * the consent line are real; the round, its time and the join button shimmer.
 */
function LobbySkeleton() {
  return (
    <div role="status" aria-label="Loading" className="min-h-dvh bg-canvas">
      <FocusHeader icon={<Video className="text-accent" />} label="Live session" />
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_400px]">
        <div>
          <Line box="h-[21px]" bar="h-2.5" className="w-48" />
          <div className="mt-1">
            <Line
              box="h-[clamp(1.925rem,3.3vw,2.75rem)]"
              bar="h-[clamp(1.25rem,2.15vw,1.8rem)] !rounded-xl"
              className="w-[min(20rem,100%)]"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-48 !rounded-full" />
            <Skeleton className="h-6 w-28 !rounded-full" />
          </div>

          <Card className="mt-8 p-6">
            <h2 className="text-headline">What to expect</h2>
            <div className="mt-2">
              {["w-full", "w-full", "w-1/2"].map((w, i) => (
                <Line key={i} box="h-[22px]" bar="h-[11px]" className={w} />
              ))}
            </div>
          </Card>
          <Card className="mt-6 p-6">
            <h2 className="text-headline">Before you join</h2>
            <ul className="mt-3 space-y-2 text-[14px] text-ink-2">
              {ALWAYS.map((text) => (
                <li key={text} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  {text}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <Skeleton className="aspect-video !rounded-2xl" />
            <div className="mt-3 flex items-center gap-4 text-[13px] text-ink-2">
              <span className="flex items-center gap-1.5">
                <Camera className="size-3.5" />
                Camera
              </span>
              <span className="flex flex-1 items-center gap-2">
                <Mic className="size-3.5 shrink-0" />
                <span className="h-1.5 flex-1 rounded-full bg-fill" />
              </span>
            </div>
            <Checkbox
              className="pointer-events-none mt-5"
              checked={false}
              onChange={() => {}}
              label="I agree to this session being recorded"
              description="Optional. Recordings are only used by the hiring team to review the session."
            />
            <Skeleton className="mt-5 h-12 !rounded-full" />
            <div className="mt-3 flex justify-center">
              <Line box="h-[19px]" bar="h-[9px]" className="w-40" />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
