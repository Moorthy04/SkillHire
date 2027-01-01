import { AppWindow, Camera, CameraOff, ClipboardX, Maximize, Mic } from "lucide-react";

/* The checks a test can run, shared by the round editor and its loading placeholder so both list the same rows. */
export const PROCTORING = [
  { key: "fullscreen", label: "Full screen", description: "Leaving full screen is flagged.", icon: <Maximize /> },
  {
    key: "tab_switch",
    label: "Tab and window switches",
    description: "Each switch away is flagged.",
    icon: <AppWindow />,
  },
  { key: "copy_paste", label: "Block copy and paste", description: "Attempts are blocked and flagged.", icon: <ClipboardX /> },
  {
    key: "screenshots",
    label: "Screenshot shield",
    description: "Hides the test on capture and focus loss, and watermarks it.",
    icon: <CameraOff />,
  },
  { key: "webcam", label: "Webcam", description: "Snapshots and face checks.", icon: <Camera /> },
  { key: "microphone", label: "Microphone", description: "Background voices are flagged.", icon: <Mic /> },
];
