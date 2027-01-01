import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Briefcase, ChevronRight, Copy, MoreHorizontal, Pencil, Plus, Trash2, Workflow, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";

import { RoundIcon, useTitle } from "@/components/domain";
import {
  ButtonLink,
  Card,
  EmptyState,
  IconButton,
  Menu,
  PageHeader,
  SearchField,
  useConfirm,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { date, EMPLOYMENT, untilDeadline, WORK_MODE } from "@/lib/format";
import { JobsListSkeleton } from "@/skeletons/hr";

const GROUPS = [
  { status: "published", title: "Live" },
  { status: "draft", title: "Drafts" },
  { status: "closed", title: "Closed" },
];

export default function HrJobs() {
  useTitle("Jobs");
  const [search, setSearch] = useState("");
  const jobs = useQuery({
    queryKey: ["hr", "jobs"],
    queryFn: () => api.get("/hr/jobs/?page_size=200"),
  });
  const all = jobs.data?.results ?? [];
  const q = search.trim().toLowerCase();
  const visible = q
    ? all.filter((j) => [j.title, j.department, j.location].some((v) => v?.toLowerCase().includes(q)))
    : all;

  return (
    <>
      <PageHeader
        title="Jobs"
        actions={
          <>
            {all.length > 4 && (
              <SearchField value={search} onChange={setSearch} placeholder="Search jobs" className="w-56 max-sm:w-full" />
            )}
            <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
              New job
            </ButtonLink>
          </>
        }
      />
      {jobs.isPending ? (
        <JobsListSkeleton />
      ) : all.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Briefcase className="size-6" />}
            title="No jobs yet"
            body="Create a job, set its rounds and publish when you're ready."
            action={
              <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
                New job
              </ButtonLink>
            }
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState title="No matches" body="Try another title, team or city." />
        </Card>
      ) : (
        <div className="space-y-10">
          {GROUPS.map((g) => {
            const items = visible.filter((j) => j.status === g.status);
            if (items.length === 0) return null;
            return (
              <section key={g.status}>
                <h2 className="mb-3 flex items-baseline gap-2 px-1 text-title-3">
                  {g.title}
                  <span className="text-[15px] font-medium text-ink-3 tabular-nums">{items.length}</span>
                </h2>
                <Card className="overflow-hidden">
                  <ul className="divide-y divide-hairline">
                    <AnimatePresence initial={false}>
                      {items.map((job) => (
                        <motion.li
                          key={job.id}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, height: 0 }}
                        >
                          <JobRow job={job} />
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

function JobRow({ job }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const refresh = () => qc.invalidateQueries({ queryKey: ["hr", "jobs"] });

  const duplicate = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${job.id}/duplicate/`),
    onSuccess: (copy) => {
      toast.success("Duplicated as a draft");
      refresh();
      navigate(`/hr/jobs/${copy.id}/edit`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const close = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${job.id}/close/`),
    onSuccess: () => {
      toast.success("Applications closed");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/hr/jobs/${job.id}/`),
    onSuccess: () => {
      toast.success("Job deleted");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const rounds = [...job.rounds].sort((a, b) => a.order - b.order);
  const current = rounds.find((r) => r.status === "open");
  const done = rounds.filter((r) => r.status === "completed").length;
  const place = job.location?.toLowerCase() === job.work_mode ? null : job.location;
  const meta = [job.department, place, WORK_MODE[job.work_mode], EMPLOYMENT[job.employment_type]].filter(Boolean);
  const to = job.status === "draft" ? `/hr/jobs/${job.id}/edit` : `/hr/jobs/${job.id}`;

  const stage =
    job.status === "draft"
      ? rounds.length
        ? `${rounds.length} ${rounds.length === 1 ? "round" : "rounds"} set up`
        : "No rounds yet"
      : current
        ? current.title
        : done === rounds.length && rounds.length
          ? "All rounds done"
          : rounds.length
            ? "Not started"
            : "No rounds";

  return (
    <div className="group relative flex items-center gap-3 py-4 pr-3 pl-5 transition-colors hover:bg-fill/40 sm:gap-5 sm:px-6">
      <div className="min-w-0 flex-1">
        <Link
          to={to}
          className="block text-[17px] leading-snug font-semibold tracking-[-0.015em] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none max-sm:line-clamp-2 sm:truncate"
        >
          {job.title}
        </Link>
        <div className="mt-0.5 truncate text-[14px] text-ink-2">{meta.join(" · ")}</div>
      </div>

      {/* where the hiring is up to */}
      <div className="hidden w-52 shrink-0 md:block">
        <div className="flex items-center gap-1">
          {rounds.map((r) => (
            <span
              key={r.id}
              title={`${r.title}: ${r.status === "open" ? "in progress" : r.status === "completed" ? "done" : "not started"}`}
              className={clsx(
                "h-[5px] flex-1 rounded-full",
                r.status === "completed" ? "bg-success" : r.status === "open" ? "bg-accent" : "bg-fill-2",
              )}
            />
          ))}
          {rounds.length === 0 && <span className="h-[5px] flex-1 rounded-full bg-fill" />}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 truncate text-[13px] text-ink-2">
          {current && <RoundIcon type={current.round_type} size={18} className="!rounded-md" />}
          <span className="truncate">{stage}</span>
        </div>
      </div>

      <div className="w-16 shrink-0 text-right sm:w-20">
        <div className="text-[20px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
          {job.applicant_count}
        </div>
        <div className="mt-1 text-[12px] text-ink-2">{job.applicant_count === 1 ? "applicant" : "applicants"}</div>
      </div>

      <div className="hidden w-36 shrink-0 text-[13px] text-ink-2 xl:block">
        {job.status === "published"
          ? untilDeadline(job.deadline)
          : job.status === "draft"
            ? `Edited ${date(job.updated_at, "d MMM")}`
            : `Closed`}
      </div>

      <div className="relative z-10 flex shrink-0 items-center">
        <Menu
          trigger={(p) => (
            <IconButton label="Job actions" size="sm" {...p}>
              <MoreHorizontal className="size-[18px]" />
            </IconButton>
          )}
          items={[
            { label: "Edit", icon: <Pencil />, onClick: () => navigate(`/hr/jobs/${job.id}/edit`) },
            {
              label: "Pipeline",
              icon: <Workflow />,
              onClick: () => navigate(`/hr/jobs/${job.id}`),
              disabled: job.status === "draft",
            },
            { label: "Duplicate", icon: <Copy />, onClick: () => duplicate.mutate() },
            "divider",
            {
              label: "Close applications",
              icon: <XCircle />,
              disabled: job.status !== "published",
              onClick: async () => {
                if (
                  await confirm({
                    title: `Close “${job.title}”?`,
                    body: "It stops taking applications. Candidates already in the process carry on.",
                    confirm: "Close applications",
                  })
                )
                  close.mutate();
              },
            },
            {
              label: "Delete",
              icon: <Trash2 />,
              danger: true,
              onClick: async () => {
                if (
                  await confirm({
                    title: `Delete “${job.title}”?`,
                    body: "This removes the job, its form and its rounds. Jobs with applicants can only be closed.",
                    confirm: "Delete",
                    danger: true,
                  })
                )
                  remove.mutate();
              },
            },
          ]}
        />
        <ChevronRight className="ml-1 size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 max-sm:hidden" />
      </div>
    </div>
  );
}
