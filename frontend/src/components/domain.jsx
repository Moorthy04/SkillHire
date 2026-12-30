import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowRight, Bookmark, ListChecks, MonitorPlay, Users } from "lucide-react";

import { Link } from "react-router";
import { toast } from "sonner";

import { Badge, Card, IconTile, OrgLogo } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  APPLICATION_STATUS,
  EMPLOYMENT,
  experienceRange,
  ROUND_TYPE,
  salaryRange,
  untilDeadline,
  WORK_MODE,
} from "@/lib/format";

export function StatusBadge({ status, className }) {
  const s = APPLICATION_STATUS[status];
  return (
    <Badge tone={s.tone} dot className={className}>
      {s.label}
    </Badge>
  );
}

export const ROUND_ICON = {
  test: <ListChecks />,
  interview: <Users />,
  live_practical: <MonitorPlay />,
};

export const ROUND_TONE = {
  test: "accent",
  interview: "violet",
  live_practical: "warning",
};

/** Glossy gradients for round tiles, in the spirit of the Apple Store's feature icons. */
export const ROUND_GLYPH = {
  test: "from-[#5ac8fa] to-[#0a6cff]",
  interview: "from-[#c77dff] to-[#7b3fe4]",
  live_practical: "from-[#ffb340] to-[#ff7a00]",
};

export function RoundIcon({ type, size = 36, className }) {
  return (
    <IconTile
      icon={ROUND_ICON[type] ?? ROUND_ICON.test}
      gradient={ROUND_GLYPH[type] ?? ROUND_GLYPH.test}
      size={size}
      className={className}
      title={ROUND_TYPE[type]}
    />
  );
}

/** "Chennai · Hybrid · Full-time": the location is dropped when it only repeats the work mode. */
export function jobPlace(job) {
  const place = job.location && job.location.toLowerCase() !== job.work_mode ? job.location : null;
  return [place, WORK_MODE[job.work_mode], EMPLOYMENT[job.employment_type]].filter(Boolean).join(" · ");
}

export function JobFacts({ job, className }) {
  return (
    <div className={clsx("text-[14px] text-ink-2", className)}>
      {jobPlace(job)}
      <span className="text-ink-3"> · {experienceRange(job.experience_min, job.experience_max)}</span>
    </div>
  );
}

export function useSaveJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug) => api.post(`/jobs/${slug}/save/`),
    onSuccess: (res) => {
      toast.success(res.is_saved ? "Saved to your list" : "Removed from saved");
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

/** As many skills as sit on one line of a job card, up to three. */
function fitSkills(skills, budget = 30) {
  const shown = [];
  let used = 0;
  for (const skill of skills) {
    if (shown.length === 3 || (shown.length && used + skill.length > budget)) break;
    shown.push(skill);
    used += skill.length;
  }
  return shown;
}

export function JobCard({ job, className }) {
  const { user } = useAuth();
  const save = useSaveJob();
  const closingSoon = new Date(job.deadline).getTime() - Date.now() < 3 * 86_400_000;
  const salary = job.show_salary ? salaryRange(job) : null;
  const skills = fitSkills(job.skills);
  return (
    <Card className={clsx("card-lift group relative flex flex-col p-6", className)}>
      <div className="flex items-center gap-3">
        <OrgLogo name={job.company.name} src={job.company.logo} size={40} />
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink-2">{job.company.name}</span>
        {job.has_applied && <Badge tone="success">Applied</Badge>}
        {user?.role === "candidate" && (
          <button
            type="button"
            onClick={() => save.mutate(job.slug)}
            className={clsx(
              "relative z-10 -mr-2 grid size-9 place-items-center rounded-full transition-colors hover:bg-fill",
              job.is_saved ? "text-accent" : "text-ink-3",
            )}
            aria-label={job.is_saved ? "Remove from saved" : "Save job"}
          >
            <Bookmark className={clsx("size-[18px]", job.is_saved && "fill-current")} />
          </button>
        )}
      </div>
      <Link
        to={`/jobs/${job.slug}`}
        className="mt-4 block text-[20px] leading-[1.2] font-bold tracking-[-0.022em] text-balance after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none"
      >
        {job.title}
      </Link>
      <JobFacts job={job} className="mt-1.5" />
      {salary && <div className="mt-3 text-[15px] font-semibold tabular-nums">{salary}</div>}
      {job.skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <span key={s} className="rounded-full bg-fill px-2.5 py-1 text-[12.5px] text-ink-2">
              {s}
            </span>
          ))}
          {job.skills.length > skills.length && (
            <span className="py-1 pl-0.5 text-[12.5px] text-ink-3">+{job.skills.length - skills.length}</span>
          )}
        </div>
      )}
      <div className="mt-auto flex items-center gap-2 pt-6 text-[13px]">
        <span className={clsx(closingSoon ? "font-medium text-warning" : "text-ink-2")}>{untilDeadline(job.deadline)}</span>
        <ArrowRight className="ml-auto size-4 -translate-x-1 text-accent opacity-0 transition-[opacity,translate] duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
      </div>
    </Card>
  );
}

export function JobCardSkeleton() {
  return (
    <Card className="p-6">
      <div className="flex gap-4">
        <div className="skeleton size-12 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-2/3" />
          <div className="skeleton h-3 w-1/3" />
        </div>
      </div>
      <div className="skeleton mt-5 h-3 w-4/5" />
      <div className="mt-4 flex gap-2">
        <div className="skeleton h-6 w-16 rounded-full" />
        <div className="skeleton h-6 w-20 rounded-full" />
      </div>
    </Card>
  );
}

/** Sets the browser tab title. */
export function useTitle(title) {
  if (typeof document !== "undefined") document.title = title ? `${title} · SkillHire` : "SkillHire";
}
