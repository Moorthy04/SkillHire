import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Lock,
  MapPin,
  ShieldAlert,
  Users,
  Wallet,
} from "lucide-react";

import { Link, useParams } from "react-router";

import { RoundIcon, useSaveJob, useTitle } from "@/components/domain";
import { Reveal } from "@/components/site/Reveal";
import { Button, ButtonLink, Card, EmptyState, OrgLogo } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  date,
  EMPLOYMENT,
  experienceRange,
  plural,
  ROUND_TYPE,
  salaryRange,
  untilDeadline,
  WORK_MODE,
} from "@/lib/format";

function Fact({ icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-fill text-ink-2 [&>svg]:size-4">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[12px] text-ink-2">{label}</div>
        <div className="text-[15px] font-medium">{value}</div>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="border-t border-hairline px-6 py-7 sm:px-8">
      <h2 className="text-title-3">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Prose({ text }) {
  return <div className="whitespace-pre-line text-[16px] leading-[1.65] text-ink-2">{text}</div>;
}

function ApplyPanel({ job }) {
  const { user } = useAuth();
  const save = useSaveJob();
  const closed = new Date(job.deadline).getTime() < Date.now();
  let body;

  if (!user) {
    body = (
      <>
        <ButtonLink
          to={`/login?next=${encodeURIComponent(`/jobs/${job.slug}/apply`)}`}
          size="lg"
          className="w-full"
          iconRight={<ArrowRight className="size-[18px]" />}
        >
          Sign in to apply
        </ButtonLink>
        <p className="mt-3 text-center text-[13px] text-ink-2">
          New here?{" "}
          <Link
            to={`/register?role=candidate&next=${encodeURIComponent(`/jobs/${job.slug}/apply`)}`}
            className="font-medium text-accent hover:underline"
          >
            Create a free account
          </Link>
        </p>
      </>
    );
  } else if (user.role !== "candidate") {
    body = (
      <div className="flex gap-3 rounded-2xl bg-fill px-4 py-3 text-[14px] text-ink-2">
        <Info className="mt-0.5 size-4 shrink-0" />
        You're signed in as a {user.role === "hr" ? "recruiter" : "admin"}. Only candidate accounts can apply.
      </div>
    );
  } else if (job.has_applied && job.application_id) {
    body = (
      <>
        <div className="mb-4 flex items-center gap-2 text-[15px] font-medium text-success">
          <CheckCircle2 className="size-5" /> You've applied
        </div>
        <ButtonLink to={`/applications/${job.application_id}`} size="lg" variant="secondary" className="w-full">
          View application
        </ButtonLink>
      </>
    );
  } else if (!job.eligibility.eligible) {
    body = (
      <div className="rounded-2xl bg-warning-soft p-4">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-warning">
          <ShieldAlert className="size-4" /> You can't apply yet
        </div>
        <ul className="mt-2 space-y-1.5 text-[14px] text-ink">
          {job.eligibility.reasons.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" />
              {r}
            </li>
          ))}
        </ul>
        {job.eligibility.reasons.some((r) => /resume|profile/i.test(r)) && (
          <ButtonLink to="/profile" variant="secondary" size="sm" className="mt-4">
            Complete profile
          </ButtonLink>
        )}
      </div>
    );
  } else {
    body = (
      <>
        <ButtonLink
          to={`/jobs/${job.slug}/apply`}
          size="lg"
          className="w-full"
          iconRight={<ArrowRight className="size-[18px]" />}
        >
          Apply now
        </ButtonLink>
      </>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <span className={clsx("text-[13px] font-medium", closed ? "text-danger" : "text-ink-2")}>
          {untilDeadline(job.deadline)}
        </span>
        {user?.role === "candidate" && (
          <Button
            size="sm"
            variant={job.is_saved ? "secondary" : "ghost"}
            icon={<Bookmark className={clsx("size-4", job.is_saved && "fill-current text-accent")} />}
            onClick={() => save.mutate(job.slug)}
            loading={save.isPending}
          >
            {job.is_saved ? "Saved" : "Save"}
          </Button>
        )}
      </div>
      <div className="mt-4">{body}</div>
      <div className="mt-6 space-y-4 border-t border-hairline pt-5">
        <Fact icon={<CalendarClock />} label="Apply by" value={date(job.deadline, "d MMMM yyyy, h:mm a")} />
        <Fact icon={<Users />} label="Openings" value={plural(job.openings, "position")} />
        {job.rounds.length > 0 && (
          <Fact icon={<Clock />} label="Selection process" value={plural(job.rounds.length, "round")} />
        )}
      </div>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="p-8">
        <div className="flex gap-5">
          <div className="skeleton size-16 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <div className="skeleton h-6 w-2/3" />
            <div className="skeleton h-4 w-1/3" />
          </div>
        </div>
        <div className="mt-10 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-3" style={{ width: `${90 - i * 7}%` }} />
          ))}
        </div>
      </Card>
      <Card className="h-64 p-6">
        <div className="skeleton h-12 w-full rounded-full" />
      </Card>
    </div>
  );
}

export default function PublicJobDetail() {
  const { slug = "" } = useParams();
  const query = useQuery({
    queryKey: ["jobs", "detail", slug],
    queryFn: () => api.get(`/jobs/${slug}/`),
  });
  const job = query.data;
  useTitle(job ? `${job.title} at ${job.company.name}` : "Job");

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError || !job) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <Card>
        <EmptyState
          icon={<Lock className="size-6" />}
          title={notFound ? "This job isn't available" : "We couldn't load this job"}
          body={notFound ? "It may have closed or been taken down." : "Check your connection and try again."}
          action={
            <ButtonLink to="/jobs" variant="secondary" icon={<ArrowLeft className="size-4" />}>
              All jobs
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const salary = job.show_salary ? salaryRange(job) : null;

  return (
    <div>
      <Link
        to="/jobs"
        className="mb-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-2 hover:text-ink"
      >
        <ArrowLeft className="size-4" /> All jobs
      </Link>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <Reveal y={12}>
          <Card className="overflow-hidden">
            <div className="relative px-6 pb-8 pt-8 sm:px-8">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(70%_100%_at_0%_0%,var(--accent-soft),transparent)]"
              />
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                <OrgLogo name={job.company.name} src={job.company.logo} size={64} />
                <div className="min-w-0">
                  <div className="text-[15px] font-medium text-ink-2">{job.company.name}</div>
                  <h1 className="mt-1 text-title-1">{job.title}</h1>
                  {job.department && <div className="mt-1 text-[15px] text-ink-2">{job.department}</div>}
                </div>
              </div>
              <div className="relative mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <Fact icon={<MapPin />} label="Location" value={job.location || "Flexible"} />
                <Fact
                  icon={<Clock />}
                  label="Type"
                  value={`${EMPLOYMENT[job.employment_type]} · ${WORK_MODE[job.work_mode]}`}
                />
                <Fact icon={<Wallet />} label="Compensation" value={salary ?? "Not disclosed"} />
                <Fact
                  icon={<Building2 />}
                  label="Experience"
                  value={experienceRange(job.experience_min, job.experience_max)}
                />
              </div>
            </div>

            <Section title="About the role">
              <Prose text={job.description} />
            </Section>
            {job.responsibilities && (
              <Section title="What you'll do">
                <Prose text={job.responsibilities} />
              </Section>
            )}
            {job.skills.length > 0 && (
              <Section title="Skills">
                <div className="flex flex-wrap gap-2">
                  {job.skills.map((s) => (
                    <span key={s} className="rounded-full bg-fill px-3.5 py-1.5 text-[14px]">
                      {s}
                    </span>
                  ))}
                </div>
              </Section>
            )}
            {job.rounds.length > 0 && (
              <Section title="How you'll be assessed">
                <ol className="relative space-y-0">
                  {job.rounds.map((r, i) => (
                    <li key={r.id} className="relative flex gap-4 pb-6 last:pb-0">
                      {i < job.rounds.length - 1 && (
                        <span
                          aria-hidden
                          className="absolute left-[19px] top-11 h-[calc(100%-36px)] w-px bg-hairline"
                        />
                      )}
                      <RoundIcon type={r.round_type} size={40} />
                      <div className="min-w-0 pt-0.5">
                        <div className="text-[13px] text-ink-3">Round {r.order}</div>
                        <div className="text-[16px] font-semibold">{r.title}</div>
                        <div className="text-[14px] text-ink-2">
                          {ROUND_TYPE[r.round_type]}
                          {["aptitude", "mcq", "coding"].includes(r.round_type)
                            ? ` · ${r.duration_minutes} min, proctored`
                            : " · on a video call"}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 flex items-start gap-2 rounded-2xl bg-fill px-4 py-3 text-[13px] text-ink-2">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  Each round has a cutoff. You'll hear whether you qualified before the next one opens.
                </p>
              </Section>
            )}
            <Section title={`About ${job.company.name}`}>
              {job.company.about ? (
                <Prose text={job.company.about} />
              ) : (
                <p className="text-[15px] text-ink-3">The company hasn't added a description yet.</p>
              )}
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-ink-2">
                {job.company.industry && <span>{job.company.industry}</span>}
                {job.company.size && <span>{job.company.size} employees</span>}
                {job.company.city && <span>{job.company.city}</span>}
                {job.company.website && (
                  <a
                    href={job.company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                  >
                    Website <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </Section>
          </Card>
        </Reveal>
        <div className="lg:sticky lg:top-24">
          <ApplyPanel job={job} />
        </div>
      </div>
    </div>
  );
}
