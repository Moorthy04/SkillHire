import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Bookmark, Brain, Clock, Code2, ListChecks, MapPin, MonitorPlay, Users, Wallet } from "lucide-react";

import { Link } from "react-router";
import { toast } from "sonner";

import { Badge, Card, OrgLogo } from "@/components/ui";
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

const ROUND_ICON = {
  aptitude: <Brain />,
  mcq: <ListChecks />,
  coding: <Code2 />,
  live_practical: <MonitorPlay />,
  interview: <Users />,
};

export const ROUND_TONE = {
  aptitude: "violet",
  mcq: "accent",
  coding: "success",
  live_practical: "warning",
  interview: "danger",
};

const toneBg = {
  neutral: "bg-fill text-ink-2",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  violet: "bg-violet-soft text-violet",
};

export function RoundIcon({ type, size = 36, className }) {
  return (
    <span
      className={clsx(
        "grid shrink-0 place-items-center rounded-xl [&>svg]:size-[45%]",
        toneBg[ROUND_TONE[type]],
        className,
      )}
      style={{ width: size, height: size }}
      title={ROUND_TYPE[type]}
    >
      {ROUND_ICON[type]}
    </span>
  );
}

export function JobFacts({ job, className }) {
  const salary = job.show_salary ? salaryRange(job) : null;
  return (
    <div
      className={clsx(
        "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-ink-2 [&_svg]:size-3.5 [&_svg]:text-ink-3",
        className,
      )}
    >
      {job.location && (
        <span className="flex items-center gap-1.5">
          <MapPin />
          {job.location}
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <Clock />
        {EMPLOYMENT[job.employment_type]} · {WORK_MODE[job.work_mode]}
      </span>
      {salary && (
        <span className="flex items-center gap-1.5">
          <Wallet />
          {salary}
        </span>
      )}
      <span>{experienceRange(job.experience_min, job.experience_max)}</span>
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

export function JobCard({ job, className }) {
  const { user } = useAuth();
  const save = useSaveJob();
  const closingSoon = new Date(job.deadline).getTime() - Date.now() < 3 * 86_400_000;
  return (
    <Card
      className={clsx(
        "group relative flex flex-col p-6 transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-float",
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <OrgLogo name={job.company.name} src={job.company.logo} size={48} />
        <div className="min-w-0 flex-1">
          <Link
            to={`/jobs/${job.slug}`}
            className="block text-[17px] font-semibold leading-6 tracking-[-0.015em] after:absolute after:inset-0"
          >
            {job.title}
          </Link>
          <div className="mt-0.5 text-[14px] text-ink-2">{job.company.name}</div>
        </div>
        {user?.role === "candidate" && (
          <button
            type="button"
            onClick={() => save.mutate(job.slug)}
            className={clsx(
              "relative z-10 grid size-9 place-items-center rounded-full transition-colors hover:bg-fill",
              job.is_saved ? "text-accent" : "text-ink-3",
            )}
            aria-label={job.is_saved ? "Remove from saved" : "Save job"}
          >
            <Bookmark className={clsx("size-[18px]", job.is_saved && "fill-current")} />
          </button>
        )}
      </div>
      <JobFacts job={job} className="mt-4" />
      {job.skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 5).map((s) => (
            <span key={s} className="rounded-full bg-fill px-2.5 py-1 text-[12px] text-ink-2">
              {s}
            </span>
          ))}
          {job.skills.length > 5 && <span className="px-1 py-1 text-[12px] text-ink-3">+{job.skills.length - 5}</span>}
        </div>
      )}
      <div className="mt-auto flex items-center justify-between gap-2 pt-5 text-[13px]">
        <span className={clsx(closingSoon ? "font-medium text-warning" : "text-ink-3")}>
          {untilDeadline(job.deadline)}
        </span>
        <span className="flex items-center gap-2">{job.has_applied && <Badge tone="success">Applied</Badge>}</span>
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
