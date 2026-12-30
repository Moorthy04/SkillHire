import { format, formatDistanceToNowStrict, isThisYear, isToday, isTomorrow, isYesterday } from "date-fns";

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

export function dateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  const time = format(d, "h:mm a");
  if (isToday(d)) return `Today, ${time}`;
  if (isTomorrow(d)) return `Tomorrow, ${time}`;
  if (isYesterday(d)) return `Yesterday, ${time}`;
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
  const days = Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return "Closed";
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

export const WORK_MODE = { onsite: "On-site", remote: "Remote", hybrid: "Hybrid" };

export const EMPLOYMENT = {
  full_time: "Full-time",
  internship: "Internship",
  contract: "Contract",
  part_time: "Part-time",
};

export const ROUND_TYPE = {
  aptitude: "Aptitude test",
  mcq: "Technical MCQ",
  coding: "Coding round",
  live_practical: "Live practical",
  interview: "Interview",
};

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

/** The round's type, or null when its title already says it ("Aptitude test" is an aptitude round). */
export function roundTypeIfNew(round) {
  const type = ROUND_TYPE[round.round_type];
  return round.title.toLowerCase().includes(type.toLowerCase().split(" ")[0]) ? null : type;
}
