import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, Rocket, Save } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";

import { FormBuilder, fromDraftFields, toDraftFields } from "@/components/hr-jobs/FormBuilder";
import { FormatGlyph, roundFacts } from "@/components/hr-jobs/rounds";
import { RoundsStep, useJobRounds } from "@/components/hr-jobs/RoundsStep";
import {
  Breadcrumbs,
  JobStatusBadge,
  nullable,
  num,
  ProblemList,
  publishProblems,
  SectionTitle,
  Stepper,
} from "@/components/hr-jobs/shared";
import { useTitle } from "@/components/domain";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  Select,
  Switch,
  TagInput,
  Textarea,
  Skeleton,
  FieldShell,
  buttonClass,
} from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import {
  date,
  EMPLOYMENT,
  experienceRange,
  fromLocalInput,
  money,
  plural,
  ROUND_TYPE,
  toLocalInput,
  WORK_MODE,
} from "@/lib/format";

const STEPS = ["Basics", "Pay & requirements", "Application form", "Rounds", "Review & publish"];

const SKILL_SUGGESTIONS = [
  "Python",
  "Django",
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "Java",
  "Spring Boot",
  "C++",
  "Go",
  "SQL",
  "PostgreSQL",
  "AWS",
  "Docker",
  "Kubernetes",
  "Machine Learning",
  "Data Structures",
  "System Design",
  "Figma",
  "Communication",
];

const STEP_FIELDS = [
  [
    "title",
    "department",
    "description",
    "responsibilities",
    "location",
    "work_mode",
    "employment_type",
    "deadline",
    "skills",
  ],
  [
    "openings",
    "experience_min",
    "experience_max",
    "salary_min",
    "salary_max",
    "salary_currency",
    "salary_period",
    "show_salary",
  ],
  ["form_fields"],
];

function emptyDraft() {
  const deadline = new Date(Date.now() + 30 * 86_400_000);
  deadline.setHours(23, 59, 0, 0);
  return {
    title: "",
    department: "",
    description: "",
    responsibilities: "",
    location: "",
    work_mode: "onsite",
    employment_type: "full_time",
    openings: "1",
    deadline: toLocalInput(deadline.toISOString()),
    skills: [],
    experience_min: "0",
    experience_max: "",
    salary_min: "",
    salary_max: "",
    salary_currency: "INR",
    salary_period: "yearly",
    show_salary: true,
    form_fields: [],
  };
}

function fromJob(job) {
  return {
    title: job.title,
    department: job.department,
    description: job.description,
    responsibilities: job.responsibilities,
    location: job.location,
    work_mode: job.work_mode,
    employment_type: job.employment_type,
    openings: String(job.openings),
    deadline: toLocalInput(job.deadline),
    skills: job.skills,
    experience_min: num(job.experience_min),
    experience_max: num(job.experience_max),
    salary_min: num(job.salary_min),
    salary_max: num(job.salary_max),
    salary_currency: job.salary_currency,
    salary_period: job.salary_period,
    show_salary: job.show_salary,
    form_fields: toDraftFields(job.form_fields),
  };
}

function toPayload(d) {
  return {
    title: d.title.trim(),
    department: d.department.trim(),
    description: d.description.trim(),
    responsibilities: d.responsibilities.trim(),
    location: d.location.trim(),
    work_mode: d.work_mode,
    employment_type: d.employment_type,
    openings: Number(d.openings) || 1,
    deadline: fromLocalInput(d.deadline),
    skills: d.skills,
    experience_min: d.experience_min || "0",
    experience_max: nullable(d.experience_max),
    salary_min: nullable(d.salary_min),
    salary_max: nullable(d.salary_max),
    salary_currency: d.salary_currency,
    salary_period: d.salary_period,
    show_salary: d.show_salary,
    form_fields: fromDraftFields(d.form_fields),
  };
}

function flatErrors(error) {
  const out = {};
  for (const [key, value] of Object.entries(error.errors)) {
    if (Array.isArray(value) && typeof value[0] === "string") out[key] = value[0];
    else if (typeof value === "string") out[key] = value;
    else if (key === "form_fields")
      out[key] = "Some questions are incomplete. Each needs a label, and choice questions need choices.";
  }
  return out;
}

export default function HrJobEditor() {
  const { id } = useParams();
  const jobId = id ? Number(id) : undefined;
  const [params, setParams] = useSearchParams();
  const step = Math.min(STEPS.length - 1, Math.max(0, Number(params.get("step") ?? 0)));
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useUser();

  const job = useQuery({
    queryKey: ["hr", "job", jobId],
    queryFn: () => api.get(`/hr/jobs/${jobId}/`),
    enabled: !!jobId,
  });
  const [draft, setDraft] = useState(emptyDraft);
  const [errors, setErrors] = useState({});
  const [problems, setProblems] = useState([]);
  const hydrated = useRef(null);
  useTitle(jobId ? `Edit ${job.data?.title ?? "job"}` : "New job");

  useEffect(() => {
    if (job.data && hydrated.current !== job.data.id) {
      hydrated.current = job.data.id;
      setDraft(fromJob(job.data));
    }
  }, [job.data]);

  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };
  const goto = (next) => setParams(next ? { step: String(next) } : {}, { replace: true });

  const save = useMutation({
    mutationFn: (payload) => (jobId ? api.patch(`/hr/jobs/${jobId}/`, payload) : api.post("/hr/jobs/", payload)),
  });

  const validate = (upTo) => {
    const e = {};
    if (upTo >= 0) {
      if (!draft.title.trim()) e.title = "Give the role a title.";
      if (!draft.description.trim()) e.description = "Describe the role so candidates know what it involves.";
      if (!draft.deadline) e.deadline = "Pick an application deadline.";
    }
    if (upTo >= 2 && draft.form_fields.some((f) => !f.label.trim())) e.form_fields = "Every question needs a label.";
    if (
      upTo >= 2 &&
      draft.form_fields.some((f) => ["select", "multiselect"].includes(f.field_type) && f.options.length < 2)
    ) {
      e.form_fields = "Choice questions need at least two choices.";
    }
    return e;
  };

  const submit = async (next) => {
    const local = validate(Math.min(step, 2));
    if (Object.keys(local).length) {
      setErrors(local);
      const bad = STEP_FIELDS.findIndex((fields) => fields.some((f) => f in local));
      if (bad >= 0 && bad !== step) goto(bad);
      toast.error("A few fields need attention.");
      return;
    }
    try {
      const saved = await save.mutateAsync(toPayload(draft));
      setErrors({});
      hydrated.current = saved.id;
      qc.setQueryData(["hr", "job", saved.id], saved);
      qc.invalidateQueries({ queryKey: ["hr", "jobs"] });
      if (!jobId) {
        toast.success("Draft saved", { description: "Keep going — you can come back any time." });
        navigate(`/hr/jobs/${saved.id}/edit${next !== undefined ? `?step=${next}` : ""}`, { replace: true });
        return;
      }
      if (next === undefined) toast.success("Changes saved");
      else goto(next);
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = flatErrors(error);
        setErrors(fieldErrors);
        const bad = STEP_FIELDS.findIndex((fields) => fields.some((f) => f in fieldErrors));
        if (bad >= 0) goto(bad);
        toast.error(error.message);
      } else toast.error("Couldn't save. Please try again.");
    }
  };

  const publish = useMutation({
    mutationFn: () => api.post(`/hr/jobs/${jobId}/publish/`),
    onSuccess: (saved) => {
      setProblems([]);
      qc.setQueryData(["hr", "job", saved.id], saved);
      qc.invalidateQueries({ queryKey: ["hr"] });
      toast.success("Your job is live", { description: "Candidates can find and apply to it now." });
      navigate(`/hr/jobs/${saved.id}`);
    },
    onError: (error) => {
      const list = publishProblems(error);
      setProblems(list);
      toast.error(error instanceof ApiError ? error.message : "Couldn't publish.");
    },
  });

  if (jobId && job.isPending) return <JobEditorSkeleton />;
  if (jobId && job.isError) {
    return (
      <Card className="p-10 text-center">
        <p className="text-title-3">This job couldn't be found.</p>
        <ButtonLink to="/hr/jobs" variant="secondary" className="mt-4">
          Back to jobs
        </ButtonLink>
      </Card>
    );
  }

  const company = user.company;
  const isLast = step === STEPS.length - 1;
  const canReach = (i) => i <= 2 || !!jobId;

  return (
    <div className="mx-auto max-w-4xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          ...(jobId
            ? [{ label: job.data?.title ?? "Job", to: job.data?.status !== "draft" ? `/hr/jobs/${jobId}` : undefined }]
            : []),
          { label: jobId ? "Edit" : "New job" },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-title-1">{jobId ? draft.title || "Untitled job" : "Create a job"}</h1>
          <div className="mt-2 flex items-center gap-2 text-[14px] text-ink-2">
            {job.data ? (
              <JobStatusBadge status={job.data.status} />
            ) : (
              <span>Nothing is published until you say so.</span>
            )}
            {job.data?.status === "published" && <span>Edits apply straight away.</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {job.data && job.data.status !== "draft" && (
            <ButtonLink to={`/hr/jobs/${jobId}`} variant="secondary" icon={<Eye className="size-4" />}>
              Pipeline
            </ButtonLink>
          )}
          {step <= 2 && (
            <Button
              variant="secondary"
              icon={<Save className="size-4" />}
              loading={save.isPending && step <= 2}
              onClick={() => submit()}
            >
              Save draft
            </Button>
          )}
        </div>
      </div>

      <Stepper
        steps={STEPS}
        current={step}
        onSelect={(i) => (step <= 2 && i > step ? submit(i) : goto(i))}
        reachable={canReach}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
          className="mt-6"
        >
          {step === 0 && <BasicsStep draft={draft} set={set} errors={errors} />}
          {step === 1 && <RequirementsStep draft={draft} set={set} errors={errors} />}
          {step === 2 && (
            <Card className="p-6 sm:p-8">
              <SectionTitle
                title="Application form"
                subtitle="Questions candidates answer when they apply. Drag to reorder."
              />
              <FormBuilder
                value={draft.form_fields}
                onChange={(v) => set("form_fields", v)}
                error={errors.form_fields}
              />
            </Card>
          )}
          {step === 3 && jobId && (
            <div className="pt-2">
              <SectionTitle title="Rounds" />
              <RoundsStep jobId={jobId} />
            </div>
          )}
          {step === 4 && job.data && (
            <ReviewStep
              job={job.data}
              problems={problems}
              companyVerified={company?.status === "verified"}
              emailVerified={user.is_email_verified}
              onEdit={goto}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-6 flex items-center justify-between gap-3">
        {step > 0 ? (
          <Button variant="ghost" icon={<ArrowLeft className="size-4" />} onClick={() => goto(step - 1)}>
            Back
          </Button>
        ) : (
          <span />
        )}
        {!isLast ? (
          <Button
            iconRight={<ArrowRight className="size-4" />}
            loading={save.isPending}
            onClick={() => (step <= 2 ? submit(step + 1) : goto(step + 1))}
          >
            {step <= 2 ? (jobId ? "Save and continue" : "Save and continue") : "Continue"}
          </Button>
        ) : job.data?.status === "published" ? (
          <ButtonLink to={`/hr/jobs/${jobId}`} iconRight={<ArrowRight className="size-4" />}>
            Go to pipeline
          </ButtonLink>
        ) : (
          <Button
            size="lg"
            icon={<Rocket className="size-4" />}
            loading={publish.isPending}
            disabled={company?.status !== "verified" || !user.is_email_verified}
            onClick={() => publish.mutate()}
          >
            {job.data?.status === "closed" ? "Reopen job" : "Publish job"}
          </Button>
        )}
      </div>
    </div>
  );
}

function BasicsStep({ draft, set, errors }) {
  return (
    <Card className="p-6 sm:p-8">
      <SectionTitle title="The role" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          label="Job title"
          value={draft.title}
          onChange={(e) => set("title", e.target.value)}
          error={errors.title}
          required
          containerClassName="sm:col-span-2"
          maxLength={160}
        />
        <Input
          label="Team or department"
          value={draft.department}
          onChange={(e) => set("department", e.target.value)}
          error={errors.department}
        />
        <Input
          label="Location"
          value={draft.location}
          onChange={(e) => set("location", e.target.value)}
          error={errors.location}
          hint="City, or “Anywhere in India”"
        />
        <Select
          label="Employment type"
          value={draft.employment_type}
          onChange={(v) => set("employment_type", v)}
          options={Object.entries(EMPLOYMENT).map(([value, label]) => ({ value: value, label }))}
        />
        <Select
          label="Work mode"
          value={draft.work_mode}
          onChange={(v) => set("work_mode", v)}
          options={Object.entries(WORK_MODE).map(([value, label]) => ({ value: value, label }))}
        />
        <Input
          label="Application deadline"
          type="datetime-local"
          value={draft.deadline}
          onChange={(e) => set("deadline", e.target.value)}
          error={errors.deadline}
          required
          containerClassName="sm:col-span-2"
        />
        <Textarea
          label="Description"
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          error={errors.description}
          required
          minRows={6}
          containerClassName="sm:col-span-2"
          hint="What the team does, what the role involves and what success looks like."
        />
        <Textarea
          label="Responsibilities"
          value={draft.responsibilities}
          onChange={(e) => set("responsibilities", e.target.value)}
          minRows={4}
          containerClassName="sm:col-span-2"
          hint="One per line works well."
        />
        <TagInput
          label="Skills"
          value={draft.skills}
          onChange={(v) => set("skills", v)}
          suggestions={SKILL_SUGGESTIONS}
          error={errors.skills}
          className="sm:col-span-2"
          hint="Press Enter after each skill"
        />
      </div>
    </Card>
  );
}

function RequirementsStep({ draft, set, errors }) {
  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-8">
        <SectionTitle title="Compensation" subtitle="Roles that show pay get noticeably more applications." />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="Minimum salary"
            type="number"
            min={0}
            value={draft.salary_min}
            onChange={(e) => set("salary_min", e.target.value)}
            error={errors.salary_min}
            hint={draft.salary_min ? money(draft.salary_min, draft.salary_currency) : undefined}
          />
          <Input
            label="Maximum salary"
            type="number"
            min={0}
            value={draft.salary_max}
            onChange={(e) => set("salary_max", e.target.value)}
            error={errors.salary_max}
            hint={draft.salary_max ? money(draft.salary_max, draft.salary_currency) : undefined}
          />
          <Select
            label="Currency"
            value={draft.salary_currency}
            onChange={(v) => set("salary_currency", v)}
            options={["INR", "USD", "EUR", "GBP", "AED", "SGD"].map((c) => ({ value: c, label: c }))}
          />
          <Select
            label="Paid"
            value={draft.salary_period}
            onChange={(v) => set("salary_period", v)}
            options={[
              { value: "yearly", label: "Per year (CTC)" },
              { value: "monthly", label: "Per month (stipend)" },
            ]}
          />
          <Switch
            className="sm:col-span-2"
            checked={draft.show_salary}
            onChange={(v) => set("show_salary", v)}
            label="Show salary to candidates"
            description="Turn off to keep the range private. You still set the exact figure on the offer letter."
          />
        </div>
      </Card>

      <Card className="p-6 sm:p-8">
        <SectionTitle title="Experience & openings" />
        <div className="grid gap-5 sm:grid-cols-3">
          <Input
            label="Minimum years"
            type="number"
            min={0}
            step="0.5"
            value={draft.experience_min}
            onChange={(e) => set("experience_min", e.target.value)}
            error={errors.experience_min}
            hint="0 for freshers"
          />
          <Input
            label="Maximum years"
            type="number"
            min={0}
            step="0.5"
            value={draft.experience_max}
            onChange={(e) => set("experience_max", e.target.value)}
            error={errors.experience_max}
            hint="Empty for no limit"
          />
          <Input
            label="Openings"
            type="number"
            min={1}
            value={draft.openings}
            onChange={(e) => set("openings", e.target.value)}
            error={errors.openings}
          />
        </div>
      </Card>
    </div>
  );
}

function ReviewStep({ job, problems, companyVerified, emailVerified, onEdit }) {
  const rounds = useJobRounds(job.id);
  const salary =
    job.salary_min || job.salary_max
      ? [job.salary_min, job.salary_max]
          .filter(Boolean)
          .map((v) => money(v, job.salary_currency))
          .join(" – ") + (job.salary_period === "monthly" ? " / month" : " / year")
      : "Not specified";
  return (
    <div className="space-y-5">
      {!companyVerified && (
        <div className="rounded-2xl bg-warning-soft p-4 text-[14px] text-warning">
          Your company is still being verified. You can finish everything now and publish as soon as it's approved.
        </div>
      )}
      {!emailVerified && (
        <div className="rounded-2xl bg-accent-soft p-4 text-[14px] text-accent">
          Confirm your email address to publish jobs.
        </div>
      )}
      <ProblemList problems={problems} />
      <ReviewCard title="The role" onEdit={() => onEdit(0)}>
        <h3 className="text-title-2">{job.title}</h3>
        <p className="mt-1 text-[15px] text-ink-2">
          {[
            job.department,
            job.location?.toLowerCase() !== job.work_mode && job.location,
            EMPLOYMENT[job.employment_type],
            WORK_MODE[job.work_mode],
            plural(job.openings, "opening"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="mt-4 line-clamp-4 whitespace-pre-line text-[15px] text-ink-2">{job.description}</p>
        {job.skills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {job.skills.map((s) => (
              <span key={s} className="rounded-full bg-fill px-2.5 py-1 text-[12px] text-ink-2">
                {s}
              </span>
            ))}
          </div>
        )}
        <p className="mt-4 text-[13px] text-ink-3">Applications close {date(job.deadline, "d MMM yyyy, h:mm a")}</p>
      </ReviewCard>
      <ReviewCard title="Pay & requirements" onEdit={() => onEdit(1)}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Fact label="Salary">
            {salary}
            {!job.show_salary && <span className="ml-1 text-ink-3">(hidden)</span>}
          </Fact>
          <Fact label="Experience">{experienceRange(job.experience_min, job.experience_max)}</Fact>
          <Fact label="Openings">{job.openings}</Fact>
        </dl>
      </ReviewCard>
      <ReviewCard title="Application form" onEdit={() => onEdit(2)}>
        {job.form_fields.length ? (
          <ul className="space-y-1.5 text-[15px]">
            {job.form_fields.map((f) => (
              <li key={f.key} className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-success" />
                {f.label}
                {!f.required && <span className="text-ink-3">(optional)</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-ink-2">Profile, resume and GitHub link only.</p>
        )}
      </ReviewCard>
      <ReviewCard title="Rounds" onEdit={() => onEdit(3)}>
        {rounds.data?.length ? (
          <ol className="space-y-3">
            {rounds.data.map((r) => (
              <li key={r.id} className="flex items-center gap-3">
                <FormatGlyph type={r.round_type} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">
                    {r.order}. {r.title}
                  </span>
                  <span className="block text-[13px] text-ink-2">
                    {[ROUND_TYPE[r.round_type], ...roundFacts(r)].join(" · ")}
                  </span>
                </span>
                {r.round_type === "test" && r.question_count === 0 && <Badge tone="warning">Needs questions</Badge>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[15px] text-ink-2">No rounds yet. Add at least one before publishing.</p>
        )}
      </ReviewCard>
      {job.status === "published" && (
        <Card className="flex items-center gap-3 p-5 text-[15px]">
          <CheckCircle2 className="size-5 text-success" /> This job is live.{" "}
          <Link to={`/hr/jobs/${job.id}`} className="font-medium text-accent hover:underline">
            Open the pipeline
          </Link>
        </Card>
      )}
    </div>
  );
}

function ReviewCard({ title, onEdit, children }) {
  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-[13px] font-semibold uppercase tracking-[0.04em] text-ink-3">{title}</span>
        <button type="button" onClick={onEdit} className="text-[14px] font-medium text-accent hover:underline">
          Edit
        </button>
      </div>
      {children}
    </Card>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-medium">{children}</dd>
    </div>
  );
}

/** A real outlined field with its real label, and a shimmer where the saved value will be. */
function FieldSkeleton({ label, width = "w-40", lines = 0, className }) {
  return (
    <FieldShell label={label} floated multiline={lines > 0} className={className}>
      {lines > 0 ? (
        <div className="flex-1 space-y-2.5 px-4 pt-5 pb-4">
          {Array.from({ length: lines }, (_, i) => (
            <Skeleton key={i} className={i === lines - 1 ? "h-3.5 w-2/3 !rounded-full" : "h-3.5 w-full !rounded-full"} />
          ))}
        </div>
      ) : (
        <div className="flex-1 px-4">
          <Skeleton className={`h-3.5 ${width} !rounded-full`} />
        </div>
      )}
    </FieldShell>
  );
}

/** The editor before the job arrives: the real breadcrumbs, step bar and field labels, with the job's own words shimmering. */
function JobEditorSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-4xl">
      <Breadcrumbs
        items={[
          { label: "Jobs", to: "/hr/jobs" },
          { label: <Skeleton className="inline-block h-3 w-28 !rounded-full align-middle" /> },
          { label: "Edit" },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-[clamp(1.925rem,3.3vw,2.75rem)] w-[min(20rem,80%)] !rounded-xl" />
          <Skeleton className="mt-2 h-6 w-20 !rounded-full" />
        </div>
        <span aria-hidden className={buttonClass("secondary", "md")}>
          <Save className="size-4" />
          Save draft
        </span>
      </div>
      <Stepper steps={STEPS} current={0} onSelect={() => {}} reachable={() => true} />
      <Card className="mt-6 p-6 sm:p-8">
        <SectionTitle title="The role" />
        <div className="grid gap-5 sm:grid-cols-2">
          <FieldSkeleton label="Job title" width="w-56" className="sm:col-span-2" />
          <FieldSkeleton label="Team or department" width="w-28" />
          <FieldSkeleton label="Location" width="w-24" />
          <FieldSkeleton label="Employment type" width="w-24" />
          <FieldSkeleton label="Work mode" width="w-20" />
          <FieldSkeleton label="Application deadline" width="w-36" className="sm:col-span-2" />
          <FieldSkeleton label="Description" lines={4} className="sm:col-span-2" />
        </div>
      </Card>
    </div>
  );
}
