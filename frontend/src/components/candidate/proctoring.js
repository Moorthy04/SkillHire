/**
 * Browser-side proctoring for assessments. A website can't block other apps, so everything here
 * detects and reports: the events land on the attempt as flags for HR to review.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { api } from "@/lib/api";

const THROTTLE_MS = 30_000;
const SNAPSHOT_EVERY_MS = 60_000;
const FACE_EVERY_MS = 3_000;
const NOISE_RMS = 0.08;
const NOISE_HOLD_MS = 3_000;

const MEDIAPIPE_VERSION = "1.5.0";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

const WARNINGS = {
  tab_hidden: "You left the test tab. This has been recorded.",
  window_blur: "You switched to another window. This has been recorded.",
  copy: "Copying is disabled during this test.",
  paste: "Pasting is disabled during this test.",
  no_face: "We can't see your face. Stay in front of the camera.",
  multiple_faces: "More than one person is visible on camera.",
  noise: "We're picking up voices or noise around you.",
  camera_off: "Your camera stopped. Turn it back on to continue fairly.",
};

const CAPTURE_HOLD_MS = 2_500;

/** What the candidate does, as opposed to what the camera or microphone guesses. Only these count toward a
 *  round's violation limit; the server holds the same list and has the final say. */
const VIOLATIONS = new Set(["tab_hidden", "window_blur", "fullscreen_exit", "copy", "paste", "screenshot"]);

/** These already have a full-screen notice of their own; a toast speaks up only to give the count. */
const COUNTED_ONLY = {
  fullscreen_exit: "You left full screen. This has been recorded.",
  screenshot: "Screenshots aren't allowed during this test. This has been recorded.",
};

/** Which screenshot shortcut a key event is, if any. The OS takes the shot before a page can veto it,
 *  so the page blanks itself, wipes the clipboard and records the attempt. */
function captureShortcut(e) {
  if (e.key === "PrintScreen") return "Print Screen";
  const meta = e.metaKey || e.getModifierState?.("OS") || e.getModifierState?.("Meta");
  if (meta && e.shiftKey && ["3", "4", "5", "6"].includes(e.key)) return `Cmd+Shift+${e.key}`;
  if (meta && e.shiftKey && e.key.toLowerCase() === "s") return "Win+Shift+S";
  return null;
}

/** Print, save page and developer tools: blocked quietly, they aren't evidence of anything. */
function blockedShortcut(e) {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && !e.shiftKey && (key === "p" || key === "s")) return true;
  if (e.key === "F12") return true;
  if (mod && (e.shiftKey || e.altKey) && ["i", "j", "c"].includes(key)) return true;
  return mod && key === "u";
}

/** Request the camera and/or microphone the round's rules need. */
export async function requestMedia(rules) {
  if (!rules.webcam && !rules.microphone) return null;
  return navigator.mediaDevices.getUserMedia({
    video: rules.webcam ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" } : false,
    audio: rules.microphone ? { echoCancellation: true, noiseSuppression: false } : false,
  });
}

export function stopMedia(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

export function fullscreenSupported() {
  return typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
}

export async function enterFullscreen() {
  if (!document.fullscreenElement && fullscreenSupported()) {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => undefined);
  }
}

export async function exitFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
}

/** Live 0–1 loudness of a stream's microphone, for meters and noise detection. */
export function useMicLevel(stream) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!stream || !track) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(new MediaStream([track])).connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buffer);
      let sum = 0;
      for (const v of buffer) sum += v * v;
      setLevel(Math.min(1, Math.sqrt(sum / buffer.length) * 4));
    }, 120);
    return () => {
      window.clearInterval(timer);
      ctx.close().catch(() => undefined);
    };
  }, [stream]);
  return level;
}

export function useProctoring({
  attemptId,
  rules,
  active,
  stream,
  video,
  limit = null,
  initialViolations = 0,
  beforeFinal,
  onLimit,
}) {
  const [flags, setFlags] = useState(0);
  const [violations, setViolations] = useState(initialViolations);
  const [fullscreenLost, setFullscreenLost] = useState(false);
  const [faceStatus, setFaceStatus] = useState("off");
  const [shield, setShield] = useState(null);
  const lastSent = useRef({});
  const live = useRef({});
  live.current = { attemptId, active, limit, violations, beforeFinal, onLimit };

  const report = useCallback(async (kind, detail = "") => {
    const { attemptId: id, active: on, limit: max, violations: count, beforeFinal: flush, onLimit: end } = live.current;
    if (!id || !on) return;
    const now = Date.now();
    if (kind !== "snapshot" && now - (lastSent.current[kind] ?? 0) < THROTTLE_MS) return;
    lastSent.current[kind] = now;
    const counted = !!max && VIOLATIONS.has(kind);
    if (kind !== "snapshot") {
      setFlags((f) => f + 1);
      const warning = WARNINGS[kind];
      if (warning && !counted) toast.warning(warning, { id: `proctor-${kind}` });
    }
    // This one could end the test: get the last answers in before the server submits it.
    if (counted && count + 1 >= max) await flush?.();
    const res = await api.post(`/attempts/${id}/events/`, { kind, detail: detail.slice(0, 200) }).catch(() => null);
    if (!counted || !res?.limit) return;
    setViolations(res.violations);
    if (res.ended) return end?.();
    const left = res.limit - res.violations;
    toast.warning(WARNINGS[kind] ?? COUNTED_ONLY[kind], {
      id: "proctor-violation",
      description: `Warning ${res.violations} of ${res.limit}. ${
        left === 1 ? "One more and your test is submitted automatically." : `${left} more and your test is submitted.`
      }`,
    });
  }, []);

  const sendSnapshot = useCallback(() => {
    const el = video.current;
    const id = live.current.attemptId;
    if (!el || !id || !el.videoWidth || !live.current.active) return;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = Math.round((el.videoHeight / el.videoWidth) * 320);
    canvas.getContext("2d")?.drawImage(el, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const form = new FormData();
        form.append("kind", "snapshot");
        form.append("snapshot", blob, `snapshot-${Date.now()}.jpg`);
        api.post(`/attempts/${id}/events/`, form).catch(() => undefined);
      },
      "image/jpeg",
      0.6,
    );
  }, [video]);

  // Fullscreen.
  useEffect(() => {
    if (!active || !rules.fullscreen) return;
    const onChange = () => {
      const lost = !document.fullscreenElement;
      setFullscreenLost(lost);
      if (lost) report("fullscreen_exit");
    };
    document.addEventListener("fullscreenchange", onChange);
    if (!document.fullscreenElement && fullscreenSupported()) setFullscreenLost(true);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [active, rules.fullscreen, report]);

  // Leaving the tab or the window.
  useEffect(() => {
    if (!active || !rules.tab_switch) return;
    const onVisibility = () => document.hidden && report("tab_hidden");
    const onBlur = () =>
      window.setTimeout(() => !document.hidden && !document.hasFocus() && report("window_blur"), 300);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [active, rules.tab_switch, report]);

  // Copy, paste and the context menu. Capture phase so editors never see the event.
  useEffect(() => {
    if (!active || !rules.copy_paste) return;
    const block = (kind) => (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      report(kind);
    };
    const onCopy = block("copy");
    const onPaste = block("paste");
    const onMenu = (e) => e.preventDefault();
    document.addEventListener("copy", onCopy, true);
    document.addEventListener("cut", onCopy, true);
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("contextmenu", onMenu, true);
    return () => {
      document.removeEventListener("copy", onCopy, true);
      document.removeEventListener("cut", onCopy, true);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("contextmenu", onMenu, true);
    };
  }, [active, rules.copy_paste, report]);

  // Camera: ended track, periodic snapshots, face detection.
  useEffect(() => {
    const track = stream?.getVideoTracks()[0];
    if (!active || !rules.webcam || !track) return;
    const onEnded = () => report("camera_off", "Camera track ended");
    track.addEventListener("ended", onEnded);
    const first = window.setTimeout(sendSnapshot, 5_000);
    const snapshots = window.setInterval(sendSnapshot, SNAPSHOT_EVERY_MS);

    let cancelled = false;
    let faceTimer = 0;
    let detector = null;
    setFaceStatus("loading");
    (async () => {
      try {
        // MediaPipe's loader script is UMD: when it sees the code editor's AMD loader (define.amd) it registers
        // itself as an anonymous AMD module instead of a global, which breaks face detection and throws inside the
        // editor. Let the editor finish loading if it has started, then hide only the define.amd marker while MediaPipe
        // loads; define itself stays, so editor modules that load meanwhile still work.
        if (document.querySelector('script[src*="/vs/loader.js"]')) {
          const { loader } = await import("@monaco-editor/react");
          await loader.init().catch(() => {});
        }
        const vision = await import("@mediapipe/tasks-vision");
        const amd = typeof window.define === "function" ? window.define.amd : undefined;
        if (amd) window.define.amd = undefined;
        try {
          const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
          const make = (delegate) =>
            vision.FaceDetector.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: FACE_MODEL, delegate },
              runningMode: "VIDEO",
              minDetectionConfidence: 0.5,
            });
          detector = await make("GPU").catch(() => make("CPU"));
        } finally {
          if (amd && typeof window.define === "function" && !window.define.amd) window.define.amd = amd;
        }
        if (cancelled) return detector.close();
        let misses = 0;
        faceTimer = window.setInterval(() => {
          const el = video.current;
          if (!el || el.readyState < 2 || !detector) return;
          const count = detector.detectForVideo(el, performance.now()).detections.length;
          if (count === 0) {
            misses += 1;
            setFaceStatus("missing");
            if (misses >= 2) report("no_face");
          } else if (count > 1) {
            misses = 0;
            setFaceStatus("multiple");
            report("multiple_faces", `${count} faces`);
          } else {
            misses = 0;
            setFaceStatus("ok");
          }
        }, FACE_EVERY_MS);
      } catch {
        // Face detection is a bonus; snapshots still go to HR if the model can't load.
        if (!cancelled) setFaceStatus("off");
      }
    })();

    return () => {
      cancelled = true;
      track.removeEventListener("ended", onEnded);
      window.clearTimeout(first);
      window.clearInterval(snapshots);
      window.clearInterval(faceTimer);
      detector?.close();
    };
  }, [active, rules.webcam, stream, video, report, sendSnapshot]);

  // Microphone: sustained loudness.
  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!active || !rules.microphone || !stream || !track) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(new MediaStream([track])).connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    let loudSince = 0;
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buffer);
      let sum = 0;
      for (const v of buffer) sum += v * v;
      const rms = Math.sqrt(sum / buffer.length);
      const now = Date.now();
      if (rms > NOISE_RMS) {
        loudSince ||= now;
        if (now - loudSince > NOISE_HOLD_MS) {
          report("noise");
          loudSince = 0;
        }
      } else {
        loudSince = 0;
      }
    }, 250);
    return () => {
      window.clearInterval(timer);
      ctx.close().catch(() => undefined);
    };
  }, [active, rules.microphone, stream, report]);

  // Screenshots: blank the test on capture shortcuts and whenever another window has focus (snipping tools,
  // screen recorders), and keep it out of print. A determined candidate can still photograph the screen,
  // which is what the watermark is for.
  useEffect(() => {
    if (!active || !rules.screenshots) return;
    let captureTimer = 0;
    const onCapture = (detail) => {
      setShield("capture");
      window.clearTimeout(captureTimer);
      captureTimer = window.setTimeout(() => setShield((s) => (s === "capture" ? null : s)), CAPTURE_HOLD_MS);
      navigator.clipboard?.writeText("").catch(() => undefined);
      report("screenshot", detail);
    };
    const onKey = (e) => {
      const capture = captureShortcut(e);
      if (capture) {
        e.preventDefault();
        // Print Screen only fires keyup on Windows; the other shortcuts count on keydown. Once each.
        if ((capture === "Print Screen") === (e.type === "keyup")) onCapture(capture);
        return;
      }
      if (e.type === "keydown" && blockedShortcut(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const onBlur = () => setShield((s) => s ?? "focus");
    const onFocus = () => setShield((s) => (s === "focus" ? null : s));
    const onVisibility = () => (document.hidden ? onBlur() : document.hasFocus() && onFocus());
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    document.documentElement.classList.add("exam-shield");
    if (!document.hasFocus()) onBlur();
    return () => {
      window.clearTimeout(captureTimer);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      document.documentElement.classList.remove("exam-shield");
      setShield(null);
    };
  }, [active, rules.screenshots, report]);

  return { flags, setFlags, violations, fullscreenLost, faceStatus, shield, report };
}
