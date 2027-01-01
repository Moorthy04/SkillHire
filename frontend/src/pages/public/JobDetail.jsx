import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, CheckCircle2, Info, Lock, ShieldAlert } from "lucide-react";

import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";

import { jobPlace, RoundIcon, useSaveJob, useTitle } from "@/components/domain";
import { Reveal } from "@/components/site/Reveal";
import { Button, ButtonLink, Card, EmptyState, OrgLogo, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  date,
  EMPLOYMENT,
  experienceRange,
  plural,
  salaryRange,
  untilDeadline,
  WORK_MODE,
  roundTypeIfNew,
} from "@/lib/format";

const HOW = {
  test: (r) => `${r.duration_minutes} min, proctored`,
  interview: (r) => `Video call, about ${r.duration_minutes} min`,
  live_practical: (r) => `Screen share, about ${r.duration_minutes} min`,
};

function Section({ title, children }) {
  return (
    <section className="px-6 py-8 sm:px-9 [&+&]:border-t [&+&]:border-hairline">
      <h2 className="text-title-3">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Prose({ text }) {
  return <div className="text-[17px] leading-[1.6] whitespace-pre-line text-ink-2">{text}</div>;
}

/** Responsibilities come in one per line; show them as a list when they do. */
function Bullets({ text }) {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
  if (lines.length < 2) return <Prose text={text} />;
  return (
    <ul className="space-y-2.5 text-[17px] leading-[1.5] text-ink-2">
      {lines.map((l) => (
        <li key={l} className="flex gap-3">
          <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-ink-3" />
          {l}
        </li>
      ))}
    </ul>
  );
}

function Spec({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
      <dt className="text-ink-2">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function ApplyPanel({ job }) {
  const { user } = useAuth();
  const save = useSaveJob();
  const closed = !job.accepting_applications;
  const salary = job.show_salary ? salaryRange(job) : null;
  const next = encodeURIComponent(`/jobs/${job.slug}/apply`);
  let body;

  if (!user) {
    body = (
      <>
        <ButtonLink to={`/login?next=${next}`} size="lg" className="w-full" iconRight={<ArrowRight className="size-[18px]" />}>
          Apply
        </ButtonLink>
        <p className="mt-3 text-center text-[13px] text-ink-2">
          New here?{" "}
          <Link to={`/register?role=candidate&next=${next}`} className="font-medium text-accent hover:underline">
            Create an account
          </Link>
        </p>
      </>
    );
  } else if (user.role !== "candidate") {
    body = (
      <div className="flex gap-3 rounded-2xl bg-fill px-4 py-3 text-[14px] text-ink-2">
        <Info className="mt-0.5 size-4 shrink-0" />
        Only candidate accounts can apply.
      </div>
    );
  } else if (job.has_applied && job.application_id) {
    body = (
      <>
        <div className="mb-3 flex items-center justify-center gap-2 text-[15px] font-medium text-success">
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
      <ButtonLink to={`/jobs/${job.slug}/apply`} size="lg" className="w-full" iconRight={<ArrowRight className="size-[18px]" />}>
        Apply
      </ButtonLink>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[22px] leading-tight font-bold tracking-[-0.02em] tabular-nums">
            {salary ?? "Salary not shown"}
          </div>
          <div className={clsx("mt-1 text-[13px] font-medium", closed ? "text-danger" : "text-ink-2")}>
            {closed ? "Applications closed" : untilDeadline(job.deadline)}
          </div>
        </div>
        {user?.role === "candidate" && (
          <Button
            size="sm"
            variant="ghost"
            className="-mr-2"
            icon={<Bookmark className={clsx("size-4", job.is_saved && "fill-current text-accent")} />}
            onClick={() => save.mutate(job.slug)}
            loading={save.isPending}
          >
            {job.is_saved ? "Saved" : "Save"}
          </Button>
        )}
      </div>
      <div className="mt-5">{body}</div>
      <dl className="mt-6 divide-y divide-hairline border-t border-hairline">
        <Spec label="Location">{job.location || "Flexible"}</Spec>
        <Spec label="Work">{WORK_MODE[job.work_mode]}</Spec>
        <Spec label="Type">{EMPLOYMENT[job.employment_type]}</Spec>
        <Spec label="Experience">{experienceRange(job.experience_min, job.experience_max)}</Spec>
        <Spec label="Openings">{job.openings}</Spec>
        <Spec label="Closes">{date(job.deadline, "d MMM yyyy")}</Spec>
      </dl>
    </Card>
  );
}

/**
 * On a phone the apply panel sits below the whole description, so a bar pinned to the bottom of the screen carries
 * the salary and the Apply button until the panel itself scrolls into view.
 */
function MobileApplyBar({ job, panel }) {
  const { user } = useAuth();
  const [panelVisible, setPanelVisible] = useState(false);
  useEffect(() => {
    const node = panel.current;
    if (!node) return;
    // Once the panel is on screen, or scrolled past it into the footer, the bar steps aside.
    const observer = new IntersectionObserver(([entry]) => setPanelVisible(entry.isIntersecting || entry.boundingClientRect.top < 0), { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [panel]);

  const canApply =
    job.accepting_applications &&
    (!user || (user.role === "candidate" && !job.has_applied && job.eligibility.eligible));
  if (!canApply) return null;
  const salary = job.show_salary ? salaryRange(job) : null;
  const to = user ? `/jobs/${job.slug}/apply` : `/login?next=${encodeURIComponent(`/jobs/${job.slug}/apply`)}`;

  return (
    <div
      aria-hidden={panelVisible}
      className={clsx(
        "glass fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--hairline)] transition-transform duration-300 lg:hidden",
        panelVisible && "pointer-events-none translate-y-full",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-semibold tabular-nums">{salary ?? job.title}</div>
        <div className="truncate text-[12px] text-ink-2">{untilDeadline(job.deadline)}</div>
      </div>
      <ButtonLink to={to} tabIndex={panelVisible ? -1 : undefined} iconRight={<ArrowRight className="size-4" />}>
        Apply
      </ButtonLink>
    </div>
  );
}

/** Bars standing in for a paragraph, each on the real line box so the text lands where the bars were. */
function Lines({ widths, box = "h-[27px]", bar = "h-[13px]" }) {
  return widths.map((w, i) => (
    <div key={i} className={clsx("flex items-center", box)}>
      <Skeleton className={clsx(bar, w, "!rounded-full")} />
    </div>
  ));
}

/**
 * The job page in outline: the back link and header, the role card with its sections and round timeline, and the
 * apply panel with its real labels.
 */
function DetailSkeleton() {
  const { user } = useAuth();
  return (
    <div role="status" aria-label="Loading">
      <span className="mb-8 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-2">
        <ArrowLeft className="size-4" /> Jobs
      </span>
      <header className="mb-10">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 shrink-0 !rounded-[22%]" />
          <Skeleton className="h-4 w-48 !rounded-full" />
        </div>
        <div className="text-display mt-5 flex h-[1.03em] items-center">
          <Skeleton className="h-[0.74em] w-[min(40rem,85%)] !rounded-full" />
        </div>
        <div className="mt-4 flex h-[28px] items-center">
          <Skeleton className="h-4 w-60 max-w-full !rounded-full" />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {["w-20", "w-16", "w-24", "w-14", "w-20"].map((w, i) => (
            <Skeleton key={i} className={clsx("h-[33px] !rounded-full", w)} />
          ))}
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <Section title="The role">
            <Lines widths={["w-full", "w-[96%]", "w-full", "w-[88%]", "w-3/5"]} />
          </Section>
          <Section title="What you'll do">
            <ul className="space-y-2.5">
              {["w-4/5", "w-2/3", "w-3/4", "w-1/2"].map((w, i) => (
                <li key={i} className="flex h-[25.5px] items-center gap-3">
                  <span className="size-1.5 shrink-0 rounded-full bg-fill-2" />
                  <Skeleton className={clsx("h-[13px] !rounded-full", w)} />
                </li>
              ))}
            </ul>
          </Section>
          <Section title="How you're assessed">
            <ol>
              {["w-36", "w-48", "w-40"].map((w, i, all) => (
                <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < all.length - 1 && (
                    <span aria-hidden className="absolute top-12 left-[19px] h-[calc(100%-52px)] w-[2px] rounded-full bg-fill-2" />
                  )}
                  <Skeleton className="size-10 shrink-0 !rounded-[28%]" />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex h-6 items-center">
                      <Skeleton className={clsx("h-3.5 !rounded-full", w)} />
                    </div>
                    <div className="mt-0.5 flex h-5 items-center">
                      <Skeleton className="h-3 w-44 max-w-full !rounded-full" />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        </Card>
        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex h-[27.5px] items-center">
                <Skeleton className="h-5 w-44 !rounded-full" />
              </div>
              <div className="mt-1 flex h-[18px] items-center">
                <Skeleton className="h-3 w-24 !rounded-full" />
              </div>
            </div>
            {user?.role === "candidate" && <Skeleton className="-mr-2 h-8 w-[76px] !rounded-full" />}
          </div>
          <Skeleton className="mt-5 h-12 w-full !rounded-full" />
          <dl className="mt-6 divide-y divide-hairline border-t border-hairline">
            {[
              ["Location", "w-20"],
              ["Work", "w-14"],
              ["Type", "w-16"],
              ["Experience", "w-20"],
              ["Openings", "w-5"],
              ["Closes", "w-24"],
            ].map(([label, w]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-3 text-[14px]">
                <dt className="text-ink-2">{label}</dt>
                <dd className="flex h-5 items-center">
                  <Skeleton className={clsx("h-3.5 !rounded-full", w)} />
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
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
  const panel = useRef(null);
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

  return (
    <div>
      <Link
        to="/jobs"
        className="mb-8 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Jobs
      </Link>

      <Reveal y={10}>
        <header className="mb-10">
          <div className="flex items-center gap-3">
            <OrgLogo name={job.company.name} src={job.company.logo} size={44} />
            <span className="text-[17px] font-medium text-ink-2">
              {job.company.name}
              {job.department && <span className="text-ink-3"> · {job.department}</span>}
            </span>
          </div>
          <h1 className="text-display mt-5 max-w-4xl text-balance">{job.title}</h1>
          <p className="mt-4 text-[19px] text-ink-2">{jobPlace(job)}</p>
          {job.skills.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {job.skills.map((s) => (
                <span key={s} className="rounded-full bg-surface px-3.5 py-1.5 text-[14px] shadow-card dark:bg-elevated">
                  {s}
                </span>
              ))}
            </div>
          )}
        </header>
      </Reveal>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Reveal y={12} delay={0.05}>
          <Card className="overflow-hidden">
            <Section title="The role">
              <Prose text={job.description} />
            </Section>
            {job.responsibilities && (
              <Section title="What you'll do">
                <Bullets text={job.responsibilities} />
              </Section>
            )}
            {job.rounds.length > 0 && (
              <Section title={`How you're assessed · ${plural(job.rounds.length, "round")}`}>
                <ol>
                  {job.rounds.map((r, i) => {
                    const type = roundTypeIfNew(r);
                    return (
                      <li key={r.id} className="relative flex gap-4 pb-6 last:pb-0">
                        {i < job.rounds.length - 1 && (
                          <span aria-hidden className="absolute top-12 left-[19px] h-[calc(100%-52px)] w-[2px] rounded-full bg-fill-2" />
                        )}
                        <RoundIcon type={r.round_type} size={40} />
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="text-[16px] font-semibold">
                            <span className="mr-1.5 text-ink-3 tabular-nums">{r.order}</span>
                            {r.title}
                          </div>
                          <div className="mt-0.5 text-[14px] text-ink-2">
                            {type && `${type} · `}
                            {(HOW[r.round_type] ?? HOW.test)(r)}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-6 flex items-start gap-2.5 rounded-2xl bg-fill/70 px-4 py-3 text-[14px] text-ink-2">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  Each round has a cutoff. You'll know if you're through before the next one opens.
                </p>
              </Section>
            )}
            <Section title={job.company.name}>
              {job.company.about ? (
                <Prose text={job.company.about} />
              ) : (
                <p className="text-[15px] text-ink-3">No description yet.</p>
              )}
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-ink-2">
                {job.company.industry && <span>{job.company.industry}</span>}
                {job.company.size && <span>{job.company.size} people</span>}
                {job.company.city && <span>{job.company.city}</span>}
                {job.company.website && (
                  <a
                    href={job.company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-accent hover:underline"
                  >
                    Website <ArrowUpRight className="size-3.5" />
                  </a>
                )}
              </div>
            </Section>
          </Card>
        </Reveal>
        <div ref={panel} className="lg:sticky lg:top-28">
          <ApplyPanel job={job} />
        </div>
      </div>
      <MobileApplyBar job={job} panel={panel} />
    </div>
  );
}
