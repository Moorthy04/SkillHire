import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  CalendarDays,
  Copy,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
  Workflow,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";

import { JobStatusBadge } from "@/components/hr-jobs/shared";
import { RoundIcon, useTitle } from "@/components/domain";
import {
  ButtonLink,
  Card,
  EmptyState,
  IconButton,
  Menu,
  PageHeader,
  Segmented,
  Skeleton,
  useConfirm,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { date, EMPLOYMENT, plural, untilDeadline, WORK_MODE } from "@/lib/format";

export default function HrJobs() {
  useTitle("Jobs");
  const [filter, setFilter] = useState("all");
  const jobs = useQuery({
    queryKey: ["hr", "jobs"],
    queryFn: () => api.get("/hr/jobs/?page_size=200"),
  });
  const all = jobs.data?.results ?? [];
  const count = (s) => all.filter((j) => j.status === s).length;
  const visible = filter === "all" ? all : all.filter((j) => j.status === filter);

  return (
    <>
      <PageHeader
        title="Jobs"
        subtitle="Every role your team is hiring for, from first draft to final offer."
        actions={
          <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
            New job
          </ButtonLink>
        }
      />
      <Segmented
        className="mb-6"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", count: all.length },
          { value: "published", label: "Live", count: count("published") },
          { value: "draft", label: "Drafts", count: count("draft") },
          { value: "closed", label: "Closed", count: count("closed") },
        ]}
      />
      {jobs.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[188px] !rounded-card" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Briefcase className="size-6" />}
            title={filter === "all" ? "No jobs yet" : "Nothing here"}
            body={
              filter === "all"
                ? "Create your first job, design its rounds and publish it when you're ready."
                : "No jobs match this filter."
            }
            action={
              filter === "all" && (
                <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
                  Create a job
                </ButtonLink>
              )
            }
          />
        </Card>
      ) : (
        <motion.div layout className="grid gap-4 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {visible.map((job) => (
              <motion.div
                key={job.id}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
              >
                <JobTile job={job} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </>
  );
}

function JobTile({ job }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const refresh = () => qc.invalidateQueries({ queryKey: ["hr", "jobs"] });

  const duplicate = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${job.id}/duplicate/`),
    onSuccess: (copy) => {
      toast.success("Job duplicated as a draft");
      refresh();
      navigate(`/hr/jobs/${copy.id}/edit`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const close = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${job.id}/close/`),
    onSuccess: () => {
      toast.success("Job closed to new applicants");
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
  return (
    <Card className="group relative flex h-full flex-col p-6 transition-shadow duration-300 hover:shadow-float">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <JobStatusBadge status={job.status} />
          </div>
          <Link
            to={job.status === "draft" ? `/hr/jobs/${job.id}/edit` : `/hr/jobs/${job.id}`}
            className="block truncate text-[19px] font-semibold tracking-[-0.018em] after:absolute after:inset-0"
          >
            {job.title}
          </Link>
          <p className="mt-0.5 truncate text-[14px] text-ink-2">
            {[job.department, job.location, `${EMPLOYMENT[job.employment_type]} · ${WORK_MODE[job.work_mode]}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="relative z-10">
          <Menu
            trigger={(p) => (
              <IconButton label="Job actions" {...p}>
                <MoreHorizontal className="size-5" />
              </IconButton>
            )}
            items={[
              { label: "Edit job", icon: <Pencil />, onClick: () => navigate(`/hr/jobs/${job.id}/edit`) },
              {
                label: "Open pipeline",
                icon: <Workflow />,
                onClick: () => navigate(`/hr/jobs/${job.id}`),
                disabled: job.status === "draft",
              },
              { label: "Duplicate", icon: <Copy />, onClick: () => duplicate.mutate() },
              "divider",
              {
                label: "Close job",
                icon: <XCircle />,
                disabled: job.status !== "published",
                onClick: async () => {
                  if (
                    await confirm({
                      title: `Close “${job.title}”?`,
                      body: "It stops accepting applications. Candidates already in the process carry on.",
                      confirm: "Close job",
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
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-fill/60 p-3.5 text-[13px]">
        <Fact icon={<Users />} label="Applicants" value={job.applicant_count} />
        <Fact icon={<Layers />} label="Rounds" value={rounds.length} />
        <Fact
          icon={<CalendarDays />}
          label={job.status === "published" ? untilDeadline(job.deadline) : "Deadline"}
          value={date(job.deadline, "d MMM")}
        />
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <div className="flex -space-x-1.5">
          {rounds.slice(0, 6).map((r) => (
            <RoundIcon key={r.id} type={r.round_type} size={30} className="ring-2 ring-surface" />
          ))}
          {rounds.length === 0 && <span className="text-[13px] text-ink-3">No rounds yet</span>}
        </div>
        <span className="text-[12px] text-ink-3">
          {job.published_at
            ? `Published ${date(job.published_at, "d MMM")}`
            : `Created ${date(job.created_at, "d MMM")}`}
          {rounds.length > 0 && ` · ${plural(rounds.length, "round")}`}
        </span>
      </div>
    </Card>
  );
}

function Fact({ icon, label, value }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 text-ink-2 [&_svg]:size-3.5">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 text-[17px] font-semibold tabular-nums tracking-[-0.01em]">{value}</div>
    </div>
  );
}
