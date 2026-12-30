import {
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  isThisYear,
  isToday,
  isTomorrow,
  isYesterday,
} from "date-fns";

/** Indian-style grouping for INR (12,00,000), standard grouping elsewhere. */
export function money(value, currency = "INR", compact = false) {
  if (value === null || value === undefined || value === "") return "";
  const amount = Number(value);
  if (compact && currency === "INR") {
    if (amount >= 1e7) return `₹${trim(amount / 1e7)} Cr`;
    if (amount >= 1e5) return `₹${trim(amount / 1e5)} L`;
    if (amount >= 1e3) return `₹${trim(amount / 1e3)}K`;
  }
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function trim(n) {
  return n.toFixed(n >= 10 ? 0 : 1).replace(/\.0$/, "");
}

export function salaryRange(job) {
  const { salary_min: min, salary_max: max, salary_currency: cur } = job;
  if (!min && !max) return null;
  const period = job.salary_period === "monthly" ? "/mo" : "/yr";
  if (min && max && min !== max) return `${money(min, cur, true)} – ${money(max, cur, true)}${period}`;
  return `${money(min ?? max, cur, true)}${period}`;
}

export function experienceRange(min, max) {
  const lo = Number(min);
  const hi = max === null ? null : Number(max);
  if (!lo && (hi === null || hi === 0)) return "Freshers welcome";
  if (hi === null) return `${lo}+ yrs`;
  return `${lo}–${hi} yrs`;
}

export function date(value, pattern = "d MMM yyyy") {
  if (!value) return "";
  return format(new Date(value), pattern);
}

const DAY = 86_400_000;

/** True for a moment later this week, when its weekday alone says which day it is. */
function thisComingWeek(d) {
  const ahead = d.getTime() - Date.now();
  return ahead > 0 && ahead < 6 * DAY;
}

export function dateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  const time = format(d, "h:mm a");
  if (isToday(d)) return `Today, ${time}`;
  if (isTomorrow(d)) return `Tomorrow, ${time}`;
  if (isYesterday(d)) return `Yesterday, ${time}`;
  if (thisComingWeek(d)) return `${format(d, "EEEE")}, ${time}`;
  return format(d, isThisYear(d) ? "EEE d MMM, h:mm a" : "d MMM yyyy, h:mm a");
}

export function ago(value) {
  if (!value) return "";
  const d = new Date(value);
  const seconds = (Date.now() - d.getTime()) / 1000;
  if (Math.abs(seconds) < 45) return "just now";
  const text = formatDistanceToNowStrict(d);
  return seconds > 0 ? `${text} ago` : `in ${text}`;
}

export function untilDeadline(value) {
  const d = new Date(value);
  if (d.getTime() <= Date.now()) return "Applications closed";
  const days = differenceInCalendarDays(d, new Date());
  if (days === 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  if (days <= 14) return `${days} days left`;
  return `Apply by ${date(value, "d MMM")}`;
}

/** Turn an ISO string into the value a datetime-local input expects. */
export function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : null;
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function plural(count, one, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** "Three" for 3, "12" for 12: small counts read better as words at the start of a sentence. */
export function spell(count) {
  return WORDS[count] ?? String(count);
}

/** "Riya", "Riya and Dev", "Riya, Dev and 2 others" from people's names. */
export function nameList(names, limit = 2) {
  if (names.length <= limit + 1) {
    return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  }
  return `${names.slice(0, limit).join(", ")} and ${names.length - limit} others`;
}

/** Consecutive items that fall on the same local day, in the order given. */
export function groupByDay(items, at = (item) => item.at) {
  const groups = [];
  for (const item of items) {
    const key = format(new Date(at(item)), "yyyy-MM-dd");
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, date: new Date(at(item)), items: [item] });
  }
  return groups;
}

/** "Today", "Tomorrow", "Yesterday", or the weekday and date. */
export function dayName(value) {
  const d = new Date(value);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  if (isYesterday(d)) return "Yesterday";
  if (thisComingWeek(d)) return format(d, "EEEE");
  return format(d, isThisYear(d) ? "EEEE d MMMM" : "EEEE d MMMM yyyy");
}

/** "Today, 4:00 PM", "Sat 9:11 PM" or "Tue 12 Jan": short enough for a narrow column. */
export function shortDateTime(value) {
  const d = new Date(value);
  const time = format(d, "h:mm a");
  if (isToday(d)) return `Today, ${time}`;
  if (isTomorrow(d)) return `Tomorrow, ${time}`;
  if (thisComingWeek(d)) return `${format(d, "EEE")} ${time}`;
  return format(d, isThisYear(d) ? "EEE d MMM" : "d MMM yyyy");
}

/* "Tomorrow, 9:00 AM" reads "tomorrow, 9:00 AM" inside a sentence; weekdays and dates keep their capitals. */
export function midSentence(text) {
  return text.replace(/^(Today|Tomorrow|Yesterday)/, (word) => word.toLowerCase());
}

export function timeOfDay(value) {
  return format(new Date(value), "h:mm a");
}

export const WORK_MODE = { onsite: "On-site", remote: "Remote", hybrid: "Hybrid" };

/* Non-breaking hyphens: "Full-time" never splits across two lines. */
export const EMPLOYMENT = {
  full_time: "Full‑time",
  internship: "Internship",
  contract: "Contract",
  part_time: "Part‑time",
};

/** A round's format. HR names each round; the format decides how it runs. */
export const ROUND_TYPE = {
  test: "Online test",
  interview: "Interview",
  live_practical: "Live practical",
};

export const isTestRound = (round) => round?.round_type === "test";
export const isLiveRound = (round) => round?.round_type === "interview" || round?.round_type === "live_practical";

const FORMAT_WORD = { test: "test", interview: "interview", live_practical: "practical" };

export const APPLICATION_STATUS = {
  applied: { label: "Applied", tone: "neutral" },
  in_progress: { label: "In rounds", tone: "accent" },
  final_review: { label: "Final review", tone: "violet" },
  selected: { label: "Selected", tone: "success" },
  on_hold: { label: "On hold", tone: "warning" },
  rejected: { label: "Not selected", tone: "danger" },
  not_qualified: { label: "Not qualified", tone: "danger" },
  offered: { label: "Offer sent", tone: "success" },
  hired: { label: "Hired", tone: "success" },
  offer_declined: { label: "Offer declined", tone: "neutral" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

/** The round's format, or null when its name already says it ("Aptitude test" is clearly a test). */
export function roundTypeIfNew(round) {
  const word = FORMAT_WORD[round.round_type];
  if (!word) return null;
  return round.title.toLowerCase().includes(word) ? null : ROUND_TYPE[round.round_type];
}

/* ---------- Career dates: "2024", "2024-06" or "Present" ---------- */

const PRESENT = /^present$/i;

/** "2024-06" → { year: 2024, month: 6 }; "2024" → { year: 2024, month: null }; anything else → null. */
export function parseMonth(value) {
  const m = /^(\d{4})(?:-(\d{1,2}))?$/.exec(String(value ?? "").trim());
  return m ? { year: Number(m[1]), month: m[2] ? Number(m[2]) : null } : null;
}

export function isPresent(value) {
  return !value || PRESENT.test(String(value).trim());
}

/** "Jun 2024", "2024" or "Present". */
export function monthLabel(value) {
  if (isPresent(value)) return "Present";
  const p = parseMonth(value);
  if (!p) return String(value);
  return p.month ? format(new Date(p.year, p.month - 1, 1), "MMM yyyy") : String(p.year);
}

/** How long a role lasted, LinkedIn style: "2 yrs 3 mos". */
function span(start, end) {
  const a = parseMonth(start);
  const now = new Date();
  const b = isPresent(end) ? { year: now.getFullYear(), month: now.getMonth() + 1 } : parseMonth(end);
  if (!a || !b) return "";
  const months = a.month && b.month ? (b.year - a.year) * 12 + (b.month - a.month) + 1 : (b.year - a.year) * 12;
  if (months <= 0) return "";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && `${years} yr${years > 1 ? "s" : ""}`, rest && `${rest} mo${rest > 1 ? "s" : ""}`]
    .filter(Boolean)
    .join(" ");
}

/** "Jun 2024 – Present · 2 yrs 7 mos". Leave out the length for education. */
export function period(start, end, { length = true } = {}) {
  const range = start ? `${monthLabel(start)} – ${monthLabel(end)}` : monthLabel(end);
  const lasted = length ? span(start, end) : "";
  return lasted ? `${range} · ${lasted}` : range;
}

/** Newest first: current roles on top, then by when they ended and began. */
export function byRecency(items) {
  const key = (value, fallback) => {
    if (isPresent(value)) return fallback;
    const p = parseMonth(value);
    return p ? p.year * 12 + (p.month ?? 12) : 0;
  };
  return [...items].sort((x, y) => key(y.end, 1e9) - key(x.end, 1e9) || key(y.start, 0) - key(x.start, 0));
}
