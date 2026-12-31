import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { AlertCircle, ArrowLeft, Check, CheckCircle2, FileText, Mail } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { JobFacts, useTitle } from "@/components/domain";
import {
  Button,
  ButtonLink,
  buttonClass,
  Card,
  Checkbox,
  EmptyState,
  FileDrop,
  Input,
  OrgLogo,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { api, ApiError, errorMessage, toFormData } from "@/lib/api";

const INPUT_TYPE = {
  text: "text",
  number: "number",
  email: "email",
  phone: "tel",
  url: "url",
  date: "date",
};

function emptyValue(field) {
  if (field.field_type === "multiselect") return [];
  if (field.field_type === "checkbox") return false;
  return "";
}

function DynamicField({ field, value, file, error, onChange, onFile }) {
  const hint = field.help_text || undefined;
  switch (field.field_type) {
    case "textarea":
      return (
        <Textarea
          label={field.label}
          required={field.required}
          hint={hint}
          error={error}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "select":
      return (
        <Select
          label={field.label}
          required={field.required}
          hint={hint}
          error={error}
          value={value || null}
          onChange={(v) => onChange(v)}
          options={field.options.map((o) => ({ value: o, label: o }))}
        />
      );
    case "multiselect": {
      const chosen = value;
      return (
        <div>
          <div className="mb-2 px-1 text-[14px] text-ink-2">
            {field.label}
            {field.required && " *"}
          </div>
          <div className="flex flex-wrap gap-2">
            {field.options.map((o) => {
              const on = chosen.includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  onClick={() => onChange(on ? chosen.filter((c) => c !== o) : [...chosen, o])}
                  className={clsx(
                    "flex h-9 items-center gap-1.5 rounded-full border px-4 text-[14px] transition-colors",
                    on ? "border-accent bg-accent-soft text-accent" : "border-hairline hover:bg-fill",
                  )}
                >
                  {on && <Check className="size-3.5" />}
                  {o}
                </button>
              );
            })}
          </div>
          {(error || hint) && (
            <p className={clsx("mt-1.5 px-1 text-[12px]", error ? "text-danger" : "text-ink-2")}>{error || hint}</p>
          )}
        </div>
      );
    }
    case "checkbox":
      return (
        <div>
          <Checkbox checked={value} onChange={onChange} label={field.label} description={hint} />
          {error && <p className="mt-1.5 pl-9 text-[12px] text-danger">{error}</p>}
        </div>
      );
    case "file":
      return (
        <FileDrop
          label={`${field.label}${field.required ? " *" : ""}`}
          hint={hint ?? "PDF, image or document · up to 10 MB"}
          file={file}
          onFile={onFile}
          error={error}
        />
      );
    default:
      return (
        <Input
          label={field.label}
          type={INPUT_TYPE[field.field_type] ?? "text"}
          required={field.required}
          hint={hint}
          error={error}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

function NotEligible({ job }) {
  const [sending, setSending] = useState(false);
  const resend = async () => {
    setSending(true);
    try {
      const res = await api.post("/auth/resend-verification/");
      toast.success(res.detail);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };
  return (
    <Card className="p-8">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-warning-soft text-warning">
          <AlertCircle className="size-5" />
        </span>
        <div>
          <h2 className="text-title-3">You can't apply just yet</h2>
          <p className="text-[14px] text-ink-2">Here's what needs to happen first.</p>
        </div>
      </div>
      <ul className="mt-6 divide-y divide-hairline">
        {job.eligibility.reasons.map((reason) => {
          const lower = reason.toLowerCase();
          const action = lower.includes("resume") ? (
            <ButtonLink to="/profile" size="sm" variant="secondary">
              Open profile
            </ButtonLink>
          ) : lower.includes("email") ? (
            <Button
              size="sm"
              variant="secondary"
              loading={sending}
              onClick={resend}
              icon={<Mail className="size-3.5" />}
            >
              Resend link
            </Button>
          ) : null;
          return (
            <li key={reason} className="flex items-center justify-between gap-4 py-3.5 text-[15px]">
              <span>{reason}</span>
              {action}
            </li>
          );
        })}
      </ul>
      <div className="mt-6">
        <ButtonLink to={`/jobs/${job.slug}`} variant="ghost" icon={<ArrowLeft className="size-4" />}>
          Back to the job
        </ButtonLink>
      </div>
    </Card>
  );
}

export default function CandidateApply() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const job = useQuery({ queryKey: ["jobs", "detail", slug], queryFn: () => api.get(`/jobs/${slug}/`) });
  const profile = useQuery({ queryKey: ["candidate", "profile"], queryFn: () => api.get("/profile/") });
  useTitle(job.data ? `Apply · ${job.data.title}` : "Apply");

  const [values, setValues] = useState({});
  const [files, setFiles] = useState({});
  const [errors, setErrors] = useState({});
  const [github, setGithub] = useState("");
  const [cover, setCover] = useState("");
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (job.data) setValues(Object.fromEntries(job.data.form_fields.map((f) => [f.key, emptyValue(f)])));
  }, [job.data]);
  useEffect(() => {
    if (profile.data) setGithub((g) => g || profile.data.github_url);
  }, [profile.data]);

  const submit = useMutation({
    mutationFn: () => {
      const payload = {
        job: job.data.id,
        form_data: JSON.stringify(values),
        cover_note: cover,
        github_url: github,
      };
      for (const [key, file] of Object.entries(files)) if (file) payload[`file_${key}`] = file;
      return api.post("/applications/", toFormData(payload));
    },
    onSuccess: (application) => {
      qc.invalidateQueries({ queryKey: ["candidate"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      setDone(application.id);
      window.setTimeout(() => navigate(`/applications/${application.id}`), 1800);
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const formErrors = e.errors.form_data;
        if (formErrors && typeof formErrors === "object" && !Array.isArray(formErrors)) {
          setErrors(
            Object.fromEntries(
              Object.entries(formErrors).map(([k, v]) => [k, Array.isArray(v) ? String(v[0]) : String(v)]),
            ),
          );
          toast.error("Please check the highlighted answers.");
          return;
        }
        const github = e.fieldError("github_url");
        if (github) setErrors((x) => ({ ...x, github_url: github }));
      }
      toast.error(errorMessage(e));
    },
  });

  if (job.isPending) return <ApplySkeleton />;
  if (job.isError || !job.data)
    return (
      <EmptyState
        title="Job not found"
        body="It may have closed or been removed."
        action={<ButtonLink to="/jobs">Browse jobs</ButtonLink>}
      />
    );
  const j = job.data;

  const validate = () => {
    const next = {};
    for (const f of j.form_fields) {
      if (!f.required) continue;
      const v = values[f.key];
      if (
        f.field_type === "file"
          ? !files[f.key]
          : f.field_type === "checkbox"
            ? false
            : v === "" || (Array.isArray(v) && !v.length)
      ) {
        next[f.key] = f.field_type === "file" ? "Please attach a file." : "This is required.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  if (done) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
        >
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 400, damping: 18 }}
            className="mx-auto grid size-20 place-items-center rounded-full bg-success text-white"
          >
            <Check className="size-10" strokeWidth={3} />
          </motion.span>
          <h1 className="text-title-1 mt-6">Application sent</h1>
          <p className="mt-2 text-[17px] text-ink-2">
            {j.company.name} has it. We'll notify you when the first round opens.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={`/jobs/${j.slug}`}
        className="mb-6 inline-flex items-center gap-1.5 text-[15px] text-accent hover:underline"
      >
        <ArrowLeft className="size-4" />
        {j.title}
      </Link>
      <div className="mb-8 flex items-center gap-4">
        <OrgLogo name={j.company.name} src={j.company.logo} size={56} />
        <div>
          <div className="text-[15px] font-medium text-ink-2">Apply to {j.company.name}</div>
          <h1 className="text-title-1">{j.title}</h1>
          <JobFacts job={j} className="mt-1" />
        </div>
      </div>

      {j.application_id ? (
        <Card>
          <EmptyState
            icon={<CheckCircle2 className="size-6 text-success" />}
            title="You've already applied"
            body="Follow every round of this application from its page."
            action={<ButtonLink to={`/applications/${j.application_id}`}>View application</ButtonLink>}
          />
        </Card>
      ) : !j.eligibility.eligible ? (
        <NotEligible job={j} />
      ) : (
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (validate()) submit.mutate();
            else toast.error("Please fill in the required answers.");
          }}
        >
          <Card className="p-6 sm:p-8">
            <h2 className="text-title-3">Your profile</h2>
            <p className="mt-0.5 text-[14px] text-ink-2">Shared with {j.company.name} along with your answers.</p>
            <div className="mt-5 flex items-center gap-4 rounded-2xl bg-fill p-4">
              <span className="grid size-11 place-items-center rounded-xl bg-surface text-accent">
                <FileText className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{profile.data?.user.full_name}</div>
                <div className="truncate text-[13px] text-ink-2">
                  {profile.data?.headline || "No headline yet"} · Résumé attached
                </div>
              </div>
              <Link to="/profile" className="text-[14px] font-medium text-accent hover:underline">
                Edit
              </Link>
            </div>
            <Input
              containerClassName="mt-5"
              label="GitHub profile"
              type="url"
              value={github}
              error={errors.github_url}
              onChange={(e) => setGithub(e.target.value)}
              hint="Optional, but recruiters love seeing your code."
            />
          </Card>

          {j.form_fields.length > 0 && (
            <Card className="p-6 sm:p-8">
              <h2 className="text-title-3">A few questions from {j.company.name}</h2>
              <div className="mt-5 space-y-5">
                {j.form_fields.map((field) => (
                  <DynamicField
                    key={field.key}
                    field={field}
                    value={values[field.key] ?? emptyValue(field)}
                    file={files[field.key] ?? null}
                    error={errors[field.key]}
                    onChange={(v) => {
                      setValues((x) => ({ ...x, [field.key]: v }));
                      setErrors(({ [field.key]: _, ...rest }) => rest);
                    }}
                    onFile={(f) => setFiles((x) => ({ ...x, [field.key]: f }))}
                  />
                ))}
              </div>
            </Card>
          )}

          <Card className="p-6 sm:p-8">
            <h2 className="text-title-3">Cover note</h2>
            <Textarea
              containerClassName="mt-5"
              label="Why you're a great fit (optional)"
              value={cover}
              onChange={(e) => setCover(e.target.value)}
              maxLength={3000}
            />
          </Card>

          {j.rounds.length > 0 && (
            <p className="px-1 text-[14px] text-ink-2">
              After you apply, {j.company.name} will run {j.rounds.length} {j.rounds.length === 1 ? "round" : "rounds"}{" "}
              on SkillHire. Proctored tests need a laptop with a webcam.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <ButtonLink to={`/jobs/${j.slug}`} variant="secondary">
              Cancel
            </ButtonLink>
            <Button type="submit" size="lg" loading={submit.isPending}>
              Submit application
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** One line of text as a placeholder: a box the height of the real line, a bar the height of its letters. */
function Line({ box, bar, className }) {
  return (
    <div className={clsx("flex items-center", box)}>
      <Skeleton className={clsx("max-w-full !rounded-full", bar, className)} />
    </div>
  );
}

/**
 * The application form before the job loads, in the page's own wrappers. The fixed parts (card headings, the
 * GitHub and cover-note fields, the buttons) are real; the job and the company's questions shimmer.
 */
function ApplySkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-3xl">
      <div className="mb-6 flex h-[22px] items-center gap-1.5 text-accent">
        <ArrowLeft className="size-4" />
        <Skeleton className="h-[11px] w-40 !rounded-full" />
      </div>
      <div className="mb-8 flex items-center gap-4">
        <Skeleton className="size-14 shrink-0 !rounded-[22%]" />
        <div className="min-w-0 flex-1">
          <Line box="h-[22px]" bar="h-[11px]" className="w-36" />
          <Line box="h-[clamp(1.925rem,3.3vw,2.75rem)]" bar="h-[clamp(1.25rem,2.15vw,1.8rem)] !rounded-xl" className="w-[min(20rem,100%)]" />
          <div className="mt-1">
            <Line box="h-[21px]" bar="h-2.5" className="w-[min(16rem,100%)]" />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <Card className="p-6 sm:p-8">
          <h2 className="text-title-3">Your profile</h2>
          <div className="mt-0.5">
            <Line box="h-[21px]" bar="h-2.5" className="w-[min(19rem,100%)]" />
          </div>
          <div className="mt-5 flex items-center gap-4 rounded-2xl bg-fill p-4">
            <span className="grid size-11 place-items-center rounded-xl bg-surface text-accent">
              <FileText className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <Line box="h-[22px]" bar="h-[11px]" className="w-32" />
              <Line box="h-[19px]" bar="h-[9px]" className="w-48" />
            </div>
            <span className="text-[14px] font-medium text-accent">Edit</span>
          </div>
          <Input
            containerClassName="mt-5"
            label="GitHub profile"
            type="url"
            value=""
            readOnly
            tabIndex={-1}
            hint="Optional, but recruiters love seeing your code."
          />
        </Card>

        <Card className="p-6 sm:p-8">
          <Line box="h-6" bar="h-[14px]" className="w-[min(17rem,100%)]" />
          <div className="mt-5 space-y-5">
            <Skeleton className="h-14 !rounded-field" />
            <Skeleton className="h-14 !rounded-field" />
          </div>
        </Card>

        <Card className="p-6 sm:p-8">
          <h2 className="text-title-3">Cover note</h2>
          <Textarea
            containerClassName="mt-5"
            label="Why you're a great fit (optional)"
            value=""
            readOnly
            tabIndex={-1}
          />
        </Card>

        <div aria-hidden className="pointer-events-none flex justify-end gap-2">
          <span className={buttonClass("secondary", "md")}>Cancel</span>
          <span className={buttonClass("primary", "lg", "opacity-40")}>Submit application</span>
        </div>
      </div>
    </div>
  );
}
