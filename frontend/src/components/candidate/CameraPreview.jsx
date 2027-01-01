import clsx from "clsx";
import { Eye, Minimize2, Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const CORNERS = ["bottom-right", "bottom-left", "top-right", "top-left"];
const KEY = "skillhire.camera";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { corner: CORNERS.includes(saved.corner) ? saved.corner : "bottom-right", small: !!saved.small };
  } catch {
    return { corner: "bottom-right", small: false };
  }
}

/* Where each corner sits: clear of the header (64px) and the footer (72px). */
const PLACE = {
  "bottom-right": "right-3 bottom-[84px] sm:right-4 sm:bottom-24",
  "bottom-left": "left-3 bottom-[84px] sm:left-4 sm:bottom-24",
  "top-right": "right-3 top-[76px] sm:right-4 sm:top-20",
  "top-left": "left-3 top-[76px] sm:left-4 sm:top-20",
};

/**
 * The proctoring camera as a floating preview. Drag it to any corner (it snaps, and the choice is kept), or shrink
 * it to a status pill. The video stays mounted and playing either way, because face detection reads its frames.
 */
export function CameraPreview({ video, status, label, hidden }) {
  const [{ corner, small }, setState] = useState(load);
  const [drag, setDrag] = useState(null);
  const box = useRef(null);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ corner, small }));
  }, [corner, small]);

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  };
  const onPointerMove = (e) => {
    if (!drag) return;
    setDrag((d) => ({ ...d, dx: e.clientX - d.x, dy: e.clientY - d.y }));
  };
  const onPointerUp = (e) => {
    if (!drag) return;
    const rect = box.current.getBoundingClientRect();
    const moved = Math.hypot(drag.dx, drag.dy) > 6;
    setDrag(null);
    if (!moved) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vertical = cy < window.innerHeight / 2 ? "top" : "bottom";
    const horizontal = cx < window.innerWidth / 2 ? "left" : "right";
    setState((s) => ({ ...s, corner: `${vertical}-${horizontal}` }));
    e.preventDefault();
  };

  const onKeyDown = (e) => {
    const [v, h] = corner.split("-");
    const next = {
      ArrowUp: `top-${h}`,
      ArrowDown: `bottom-${h}`,
      ArrowLeft: `${v}-left`,
      ArrowRight: `${v}-right`,
    }[e.key];
    if (next) {
      e.preventDefault();
      setState((s) => ({ ...s, corner: next }));
    }
  };

  return (
    <div
      ref={box}
      role="group"
      tabIndex={hidden ? -1 : 0}
      aria-label="Camera preview. Drag it, or use the arrow keys, to move it to another corner."
      aria-hidden={hidden}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={onKeyDown}
      style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
      className={clsx(
        "group fixed z-30 touch-none overflow-hidden bg-black shadow-float ring-1 ring-white/10 select-none focus-visible:outline-2 focus-visible:outline-accent",
        PLACE[corner],
        drag ? "cursor-grabbing" : "cursor-grab transition-[top,bottom,left,right,width] duration-300",
        small ? "rounded-full" : "w-28 rounded-2xl sm:w-40",
        hidden && "pointer-events-none opacity-0",
      )}
    >
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        className={clsx(
          "-scale-x-100 object-cover",
          small ? "pointer-events-none absolute size-px opacity-0" : "aspect-[4/3] w-full",
        )}
      />
      {small ? (
        <button
          type="button"
          onClick={() => setState((s) => ({ ...s, small: false }))}
          aria-label="Show the camera preview"
          className="flex h-9 items-center gap-1.5 px-3 text-[12px] font-medium text-white"
        >
          <span className={clsx("size-2 rounded-full", status)} />
          <Video className="size-3.5" />
          {label}
        </button>
      ) : (
        <>
          <span className="pointer-events-none absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            <span className={clsx("size-1.5 rounded-full", status)} />
            <Eye className="size-3" />
            {label}
          </span>
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, small: true }))}
            aria-label="Shrink the camera preview"
            title="Shrink"
            className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-black/55 text-white opacity-100 backdrop-blur transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <Minimize2 className="size-3" />
          </button>
        </>
      )}
    </div>
  );
}
