import { ChefHat, FileText, GitMerge, Globe, Palette, Terminal } from "lucide-react";

import {
  CodeforcesIcon,
  GithubIcon,
  KaggleIcon,
  LeetcodeIcon,
  LinkedinIcon,
  MediumIcon,
  StackoverflowIcon,
  XIcon,
  YoutubeIcon,
} from "@/components/ui";

/* Every place a candidate might have a profile. A pasted URL is recognised by its host, so nobody has to pick
   the platform from a list. `brand` tints the platform's tile; ink-coloured brands stay neutral. */
const PLATFORMS = [
  { id: "github", name: "GitHub", hosts: ["github.com"], icon: GithubIcon, brand: "var(--ink)" },
  { id: "linkedin", name: "LinkedIn", hosts: ["linkedin.com"], icon: LinkedinIcon, brand: "#0a66c2" },
  { id: "leetcode", name: "LeetCode", hosts: ["leetcode.com", "leetcode.cn"], icon: LeetcodeIcon, brand: "#f89f1b" },
  { id: "hackerrank", name: "HackerRank", hosts: ["hackerrank.com"], icon: Terminal, brand: "#1ba94c" },
  { id: "codechef", name: "CodeChef", hosts: ["codechef.com"], icon: ChefHat, brand: "#8a5a3c" },
  { id: "codeforces", name: "Codeforces", hosts: ["codeforces.com"], icon: CodeforcesIcon, brand: "#1f8acb" },
  { id: "kaggle", name: "Kaggle", hosts: ["kaggle.com"], icon: KaggleIcon, brand: "#20beff" },
  { id: "stackoverflow", name: "Stack Overflow", hosts: ["stackoverflow.com"], icon: StackoverflowIcon, brand: "#f48024" },
  { id: "gitlab", name: "GitLab", hosts: ["gitlab.com"], icon: GitMerge, brand: "#fc6d26" },
  { id: "medium", name: "Medium", hosts: ["medium.com"], icon: MediumIcon, brand: "var(--ink)" },
  { id: "x", name: "X", hosts: ["x.com", "twitter.com"], icon: XIcon, brand: "var(--ink)" },
  { id: "youtube", name: "YouTube", hosts: ["youtube.com", "youtu.be"], icon: YoutubeIcon, brand: "#ff0033" },
  { id: "behance", name: "Behance", hosts: ["behance.net"], icon: Palette, brand: "#1769ff" },
  { id: "dribbble", name: "Dribbble", hosts: ["dribbble.com"], icon: Palette, brand: "#ea4c89" },
];

const WEBSITE = { id: "website", name: "Website", icon: Globe, brand: "#8e5cf0" };
export const RESUME = { id: "resume", name: "Résumé", icon: FileText, brand: "var(--accent)" };

/** The platforms people are prompted for first, in this order. */
export const SUGGESTED = ["github", "linkedin", "leetcode"].map((id) => PLATFORMS.find((p) => p.id === id));

/** "github.com/riya" or "https://github.com/riya" → a URL object, or null for anything that isn't a web address. */
export function toUrl(value) {
  const text = String(value ?? "").trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

/** The platform a link belongs to; anything unrecognised is a website. */
export function platformOf(value) {
  const host = toUrl(value)?.hostname.replace(/^www\./, "");
  if (!host) return WEBSITE;
  return PLATFORMS.find((p) => p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) ?? WEBSITE;
}

// Path words that come before the username on various sites: /in/riya, /u/riya, /users/123/riya…
const NOT_A_NAME = new Set(["in", "u", "profile", "profiles", "users", "user", "c", "channel", "pub"]);

/** What people call the link out loud: "riyasharma" on a platform, "riyasharma.dev" for a website. */
export function handleOf(value) {
  const url = toUrl(value);
  if (!url) return String(value ?? "");
  const host = url.hostname.replace(/^www\./, "");
  const platform = platformOf(value);
  if (platform === WEBSITE) return `${host}${url.pathname.replace(/\/$/, "")}`;
  const name = url.pathname
    .split("/")
    .filter((s) => s && !NOT_A_NAME.has(s.toLowerCase()) && !/^\d+$/.test(s))[0];
  if (name) return decodeURIComponent(name);
  // riya.medium.com and the like keep the name in the host.
  const sub = host.split(".")[0];
  return platform.hosts.includes(host) ? host : sub;
}

/** "github.com" for a link, for a quiet line under a title. */
export function hostOf(value) {
  return toUrl(value)?.hostname.replace(/^www\./, "") ?? "";
}

/** The canonical form we store: always https, no trailing slash. */
export function normalizeUrl(value) {
  const url = toUrl(value);
  return url ? url.href.replace(/\/$/, "") : String(value ?? "").trim();
}
