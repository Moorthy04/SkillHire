import { useSyncExternalStore } from "react";

/*
 * The colour of the canvas: SkillHire's silver, or one of five tints. Everything else, cards, glass, text, stays
 * put; only the paper underneath changes. Each tint comes in two papers, pale for light mode and a near-black
 * with the same hue for dark mode, so one choice carries across both. The choice lives in localStorage and
 * index.html applies it before the first paint.
 */

const KEY = "skillhire.tint";
const listeners = new Set();

/*
 * `canvas` and `night` mirror index.css's light and dark papers, for the browser's toolbar colour and the
 * swatches; `ink` is the drop's colour on the button. The plain dark paper is black, so silver is named for it.
 */
export const TINTS = [
  { id: "silver", label: "Silver", nightLabel: "Black", canvas: "#f5f5f7", night: "#000000", ink: "#a1a1a6" },
  { id: "mint", label: "Mint", canvas: "#eef8f1", night: "#04130b", ink: "#34b36a" },
  { id: "lilac", label: "Lilac", canvas: "#f6f1fb", night: "#0f0818", ink: "#a76ee0" },
  { id: "peach", label: "Peach", canvas: "#fcf4ec", night: "#150c04", ink: "#eb8a3c" },
  { id: "sky", label: "Sky", canvas: "#eff4fc", night: "#040c1a", ink: "#4a8fe8" },
  { id: "rose", label: "Rose", canvas: "#fcf0f1", night: "#16060a", ink: "#e5627a" },
];

const isDark = () => document.documentElement.dataset.theme === "dark";

/** The paper a tint lays down in the given appearance. */
export const paperOf = (tint, dark = isDark()) => (dark ? tint.night : tint.canvas);

/** What a tint is called in the given appearance. */
export const nameOf = (tint, dark = isDark()) => (dark && tint.nightLabel) || tint.label;

function current() {
  const saved = localStorage.getItem(KEY);
  return TINTS.find((t) => t.id === saved) ?? TINTS[0];
}

function paint(tint) {
  const root = document.documentElement;
  if (tint.id === "silver") delete root.dataset.tint;
  else root.dataset.tint = tint.id;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", paperOf(tint));
}

/**
 * Change the canvas. Given the point that was clicked, the new colour spreads out from it like ink in water;
 * otherwise, or with reduced motion, it simply changes.
 */
export function setTint(id, origin) {
  const tint = TINTS.find((t) => t.id === id) ?? TINTS[0];
  localStorage.setItem(KEY, tint.id);
  const root = document.documentElement;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const done = () => listeners.forEach((listener) => listener());
  if (!origin || !document.startViewTransition || calm) {
    paint(tint);
    done();
    return;
  }
  root.classList.add("tinting");
  const transition = document.startViewTransition(() => {
    paint(tint);
    done();
  });
  transition.ready
    .then(() => {
      const { x, y } = origin;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => root.classList.remove("tinting"));
}

/** The tint after this one, round and round, the way the drop button steps through them. */
export function nextTint(origin) {
  const index = TINTS.findIndex((t) => t.id === current().id);
  setTint(TINTS[(index + 1) % TINTS.length].id, origin);
}

window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  paint(current());
  listeners.forEach((listener) => listener());
});

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTint() {
  return useSyncExternalStore(subscribe, current);
}
