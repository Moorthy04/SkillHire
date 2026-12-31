import { useSyncExternalStore } from "react";

import { paperOf, TINTS } from "@/lib/tint";

/*
 * Light, dark or whatever the system says. The choice lives in localStorage; index.html applies it before the
 * first paint so a page never flashes the wrong theme. The resolved theme sits on <html data-theme>.
 */

const KEY = "skillhire.theme";
const system = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function preference() {
  const saved = localStorage.getItem(KEY);
  return saved === "light" || saved === "dark" ? saved : "system";
}

function resolved() {
  const pref = preference();
  return pref === "system" ? (system.matches ? "dark" : "light") : pref;
}

const canvasOf = (id, dark) => paperOf(TINTS.find((t) => t.id === id) ?? TINTS[0], dark);

function apply() {
  const theme = resolved();
  const root = document.documentElement;
  // Switch every colour at once: per-element colour transitions would ripple across the page.
  root.classList.add("theme-switching");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute("content", canvasOf(localStorage.getItem("skillhire.tint"), theme === "dark"));
  }
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  listeners.forEach((listener) => listener());
}

export function setTheme(pref) {
  if (pref === "system") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, pref);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A soft cross-fade, the way macOS eases between appearances.
  if (document.startViewTransition && !calm) document.startViewTransition(apply);
  else apply();
}

system.addEventListener("change", () => preference() === "system" && apply());
window.addEventListener("storage", (e) => e.key === KEY && apply());

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `preference` is what the person picked; `theme` is what's on screen right now. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, preference);
  const theme = useSyncExternalStore(subscribe, resolved);
  return { preference: pref, theme, setTheme };
}
