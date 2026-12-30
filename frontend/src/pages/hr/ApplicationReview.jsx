import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Code,
  Download,
  ExternalLink,
  FileSignature,
  FileText,
  Globe,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { RoundIcon, StatusBadge, useTitle } from "@/components/domain";
import { AttemptReview } from "@/components/hr/AttemptReview";
import { OfferCard } from "@/components/hr/OfferCard";
import { OfferComposer } from "@/components/hr/OfferComposer";
import { Avatar, Badge, Button, Card, EmptyState, PageSpinner, ProgressBar, Tabs, useConfirm } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { APPLICATION_STATUS, ago, date, dateTime, roundTypeIfNew } from "@/lib/format";

const PROGRESS = {
  invited: { label: "Invited", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "accent" },
  in_progress: { label: "In progress", tone: "accent" },
  completed: { label: "Awaiting result", tone: "violet" },
  absent: { label: "Absent", tone: "danger" },
  qualified: { label: "Qualified", tone: "success" },
  not_qualified: { label: "Not qualified", tone: "danger" },
};

const RECOMMENDATION = {
  strong_yes: { label: "Strong yes", tone: "success" },
  yes: { label: "Yes", tone: "success" },
  no: { label: "No", tone: "danger" },
  strong_no: { label: "Strong no", tone: "danger" },
};

function Section({ title, children, className }) {
  return (
    <Card className={clsx("p-6", className)}>
      <h3 className="mb-4 text-title-3">{title}</h3>
      {children}
    </Card>
  );
}

function LinkPill({ href, icon, label }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-9 items-center gap-2 rounded-full bg-fill px-4 text-[14px] font-medium transition-colors hover:bg-fill-2 [&>svg]:size-4 [&>svg]:text-ink-2"
    >
      {icon}
      {label}
      <ExternalLink className="!size-3 !text-ink-3" />
    </a>
  );
}

function answerText(value) {
  if (value === null || value === undefined || value === "") return <span className="text-ink-3">—</span>;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function DecisionBar({ app }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const decide = useMutation({
    mutationFn: (body) => api.post(`/hr/applications/${app.id}/decide/`, body),
    onSuccess: (_, v) => {
      toast.success(`${app.candidate.name} marked ${APPLICATION_STATUS[v.decision].label.toLowerCase()}`);
      qc.invalidateQueries({ queryKey: ["hr"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const ask = async (decision) => {
    const copy = {
      selected: {
        title: `Select ${app.candidate.name}?`,
        body: "They'll be told they're selected. You can then send the offer.",
        confirm: "Select",
        danger: false,
      },
      rejected: {
        title: `Reject ${app.candidate.name}?`,
        body: "They'll get a courteous email. This closes the application.",
        confirm: "Reject",
        danger: true,
      },
      on_hold: {
        title: "Put on hold?",
        body: "They'll be told their application is on hold.",
        confirm: "Put on hold",
        danger: false,
      },
    }[decision];
    const result = await confirm({ ...copy, reason: { label: "Internal note (optional)" } });
    if (result === false) return;
    decide.mutate({ decision, note: typeof result === "string" ? result : "" });
  };

  const options = [
    { decision: "selected", label: "Select", icon: <ThumbsUp className="size-4" />, variant: "success" },
    { decision: "on_hold", label: "Hold", icon: <PauseCircle className="size-4" />, variant: "secondary" },
    { decision: "rejected", label: "Reject", icon: <ThumbsDown className="size-4" />, variant: "danger-soft" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-card bg-violet-soft px-6 py-4"
    >
      <div>
        <div className="text-headline text-violet">
          {app.status === "on_hold" ? "On hold — ready when you are" : "Cleared every round"}
        </div>
        <div className="text-[14px] text-ink-2">Make the final call for {app.candidate.name}.</div>
      </div>
      <div className="flex flex-wrap gap-2">
        {options
          .filter((o) => o.decision !== app.status)
          .map((o) => (
            <Button
              key={o.decision}
              variant={o.variant}
              icon={o.icon}
              loading={decide.isPending && decide.variables?.decision === o.decision}
              onClick={() => ask(o.decision)}
            >
              {o.label}
            </Button>
          ))}
      </div>
    </motion.div>
  );
}

export default function HrApplicationReview() {
  const { id } = useParams();
  const [tab, setTab] = useState("overview");
  const [attempt, setAttempt] = useState(null);
  const [composer, setComposer] = useState(false);
  const {
    data: app,
    isPending,
    error,
  } = useQuery({
    queryKey: ["hr", "application", id],
    queryFn: () => api.get(`/hr/applications/${id}/`),
  });
  useTitle(app ? app.candidate.name : "Candidate");

  if (isPending) return <PageSpinner />;
  if (error || !app)
    return (
      <EmptyState
        title="Candidate not found"
        body={errorMessage(error)}
        action={
          <Link to="/hr/candidates" className="text-accent">
            Back to candidates
          </Link>
        }
      />
    );

  const profile = app.profile;
  const progressByRound = new Map(app.progress.map((p) => [p.round, p]));
  const attemptByRound = new Map(app.attempts.map((a) => [a.round, a]));
  const sessionByRound = new Map(app.sessions.map((s) => [s.round, s]));
  const decidable = ["final_review", "on_hold"].includes(app.status) || (app.status === "selected" && !app.offer);
  const resume = app.resume ?? profile?.resume;

  return (
    <>
      <Link
        to={`/hr/jobs/${app.job.id}`}
        className="mb-5 inline-flex items-center gap-1.5 text-[14px] text-ink-2 hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        {app.job.title}
      </Link>

      <div className="mb-8 flex flex-wrap items-start gap-5">
        <Avatar name={app.candidate.name} src={app.candidate.avatar} size={72} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-title-1">{app.candidate.name}</h1>
            <StatusBadge status={app.status} />
          </div>
          {app.candidate.headline && <p className="mt-1 text-[17px] text-ink-2">{app.candidate.headline}</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-ink-2 [&_svg]:size-4 [&_svg]:text-ink-3">
            <a href={`mailto:${app.candidate.email}`} className="flex items-center gap-1.5 hover:text-ink">
              <Mail />
              {app.candidate.email}
            </a>
            {profile?.user.phone && (
              <span className="flex items-center gap-1.5">
                <Phone />
                {profile.user.phone}
              </span>
            )}
            {profile?.location && (
              <span className="flex items-center gap-1.5">
                <MapPin />
                {profile.location}
              </span>
            )}
            <span>Applied {ago(app.created_at)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {resume && (
            <a
              href={resume}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-fill px-5 text-[15px] font-medium hover:bg-fill-2"
            >
              <Download className="size-4" />
              Resume
            </a>
          )}
          {app.status === "selected" && !app.offer && (
            <Button icon={<FileSignature className="size-4" />} onClick={() => setComposer(true)}>
              Create offer
            </Button>
          )}
        </div>
      </div>

      {decidable && <DecisionBar app={app} />}

      {app.offer && (
        <Card className="mb-6 p-6">
          <h3 className="mb-4 text-title-3">Offer</h3>
          <OfferCard offer={app.offer} />
        </Card>
      )}

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: "overview", label: "Overview" },
          { value: "application", label: "Application" },
          { value: "rounds", label: "Rounds", count: app.job.rounds.length },
          { value: "sessions", label: "Live sessions", count: app.sessions.length },
          { value: "history", label: "History" },
        ]}
      />

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {profile?.about && (
              <Section title="About">
                <p className="whitespace-pre-wrap text-[15px] leading-6 text-ink-2">{profile.about}</p>
              </Section>
            )}
            <Section title="Experience">
              {profile?.experience?.length ? (
                <ol className="space-y-5">
                  {profile.experience.map((e, i) => (
                    <li key={i} className="flex gap-4">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
                      <div>
                        <div className="text-[15px] font-semibold">{e.title}</div>
                        <div className="text-[14px] text-ink-2">
                          {e.company} · {e.start} – {e.end || "Present"}
                        </div>
                        {e.summary && <p className="mt-1.5 text-[14px] text-ink-2">{e.summary}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[15px] text-ink-3">
                  {Number(profile?.experience_years ?? 0)
                    ? `${profile?.experience_years} years of experience.`
                    : "No work experience listed."}
                </p>
              )}
            </Section>
            <Section title="Education">
              {profile?.education?.length ? (
                <ol className="space-y-4">
                  {profile.education.map((e, i) => (
                    <li key={i}>
                      <div className="text-[15px] font-semibold">{e.degree}</div>
                      <div className="text-[14px] text-ink-2">
                        {e.school} · {e.start} – {e.end}
                        {e.score && ` · ${e.score}`}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[15px] text-ink-3">No education listed.</p>
              )}
            </Section>
          </div>
          <div className="space-y-6">
            <Section title="Skills">
              {app.candidate.skills.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {app.candidate.skills.map((s) => (
                    <span key={s} className="rounded-full bg-fill px-3 py-1 text-[13px]">
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[15px] text-ink-3">No skills listed.</p>
              )}
            </Section>
            {(profile?.github_url || profile?.linkedin_url || profile?.portfolio_url || app.github_url) && (
              <Section title="Links">
                <div className="flex flex-wrap gap-2">
                  {(app.github_url || profile?.github_url) && (
                    <LinkPill href={app.github_url || profile.github_url} icon={<Code />} label="GitHub" />
                  )}
                  {profile?.linkedin_url && <LinkPill href={profile.linkedin_url} icon={<Globe />} label="LinkedIn" />}
                  {profile?.portfolio_url && (
                    <LinkPill href={profile.portfolio_url} icon={<Globe />} label="Portfolio" />
                  )}
                </div>
              </Section>
            )}
          </div>
        </div>
      )}

      {tab === "application" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Section title="Answers" className="lg:col-span-2">
            {app.answers.length ? (
              <dl className="divide-y divide-hairline">
                {app.answers.map((a) => {
                  const file = app.files.find((f) => f.field_key === a.key);
                  return (
                    <div key={a.key} className="py-3.5 first:pt-0 last:pb-0">
                      <dt className="text-[13px] text-ink-2">{a.label}</dt>
                      <dd className="mt-1 whitespace-pre-wrap text-[15px]">
                        {a.field_type === "file" ? (
                          file ? (
                            <a
                              href={file.file}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
                            >
                              <FileText className="size-4" />
                              Open file
                            </a>
                          ) : (
                            <span className="text-ink-3">—</span>
                          )
                        ) : a.field_type === "url" && a.value ? (
                          <a
                            href={String(a.value)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-accent hover:underline"
                          >
                            {String(a.value)}
                          </a>
                        ) : (
                          answerText(a.value)
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            ) : (
              <p className="text-[15px] text-ink-3">This job didn't ask any extra questions.</p>
            )}
          </Section>
          <div className="space-y-6">
            <Section title="Cover note">
              {app.cover_note ? (
                <p className="whitespace-pre-wrap text-[15px] leading-6 text-ink-2">{app.cover_note}</p>
              ) : (
                <p className="text-[15px] text-ink-3">No cover note.</p>
              )}
            </Section>
            {app.github_url && (
              <Section title="GitHub">
                <LinkPill
                  href={app.github_url}
                  icon={<Code />}
                  label={app.github_url.replace(/^https?:\/\/(www\.)?/, "")}
                />
              </Section>
            )}
          </div>
        </div>
      )}

      {tab === "rounds" && (
        <div className="space-y-3">
          {app.job.rounds.map((r) => {
            const p = progressByRound.get(r.id);
            const a = attemptByRound.get(r.id);
            const s = sessionByRound.get(r.id);
            const pct = p?.percentage !== null && p?.percentage !== undefined ? Number(p.percentage) : null;
            return (
              <Card key={r.id} className={clsx("flex flex-wrap items-center gap-5 p-5", !p && "opacity-55")}>
                <RoundIcon type={r.round_type} size={44} />
                <div className="min-w-[180px] flex-1">
                  <div className="text-[12px] font-medium text-ink-3">
                    Round {r.order}
                    {roundTypeIfNew(r) && ` · ${roundTypeIfNew(r)}`}
                  </div>
                  <div className="text-[16px] font-semibold">{r.title}</div>
                </div>
                {pct !== null ? (
                  <div className="w-44">
                    <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                      <span className="font-semibold tabular-nums">{pct.toFixed(0)}%</span>
                      <span className="tabular-nums text-ink-3">
                        {Number(p.score)}/{Number(p.max_score)}
                      </span>
                    </div>
                    <ProgressBar
                      value={pct}
                      tone={p.status === "not_qualified" ? "danger" : p.status === "qualified" ? "success" : "accent"}
                    />
                  </div>
                ) : (
                  <div className="w-44 text-[13px] text-ink-3">{p ? "No score yet" : "Not reached"}</div>
                )}
                <div className="flex w-56 items-center justify-end gap-2">
                  {p && <Badge tone={PROGRESS[p.status].tone}>{PROGRESS[p.status].label}</Badge>}
                  {p?.hr_override && <Badge tone="warning">Override</Badge>}
                  {a && a.flag_count > 0 && (
                    <Badge tone="warning">
                      <AlertTriangle className="size-3" />
                      {a.flag_count}
                    </Badge>
                  )}
                </div>
                <div className="w-32 text-right">
                  {a ? (
                    <Button size="sm" variant="secondary" onClick={() => setAttempt(a.id)}>
                      Review answers
                    </Button>
                  ) : s ? (
                    <Button size="sm" variant="secondary" onClick={() => setTab("sessions")}>
                      Scorecard
                    </Button>
                  ) : null}
                </div>
              </Card>
            );
          })}
          {!app.job.rounds.length && <EmptyState title="No rounds" body="This job has no rounds set up." />}
        </div>
      )}

      {tab === "sessions" &&
        (app.sessions.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {app.sessions.map((s) => {
              const round = app.job.rounds.find((r) => r.id === s.round);
              const rec = s.recommendation ? RECOMMENDATION[s.recommendation] : null;
              return (
                <Card key={s.id} className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {round && <RoundIcon type={round.round_type} />}
                      <div>
                        <div className="text-[16px] font-semibold">{round?.title ?? "Live session"}</div>
                        <div className="text-[13px] text-ink-2">
                          {dateTime(s.scheduled_at)}
                          {s.interviewer && ` · ${s.interviewer}`}
                        </div>
                      </div>
                    </div>
                    {rec ? <Badge tone={rec.tone}>{rec.label}</Badge> : <Badge>{s.status.replace("_", "-")}</Badge>}
                  </div>
                  {s.scores.length > 0 && (
                    <div className="mt-5 space-y-3">
                      {s.scores.map((c) => (
                        <div key={c.name}>
                          <div className="mb-1 flex justify-between text-[13px]">
                            <span>{c.name}</span>
                            <span className="tabular-nums text-ink-2">
                              {c.score}/{c.max}
                            </span>
                          </div>
                          <ProgressBar value={(100 * c.score) / c.max} />
                        </div>
                      ))}
                      <div className="flex justify-between border-t border-hairline pt-3 text-[15px] font-semibold">
                        <span>Total</span>
                        <span className="tabular-nums">
                          {Number(s.total_score)}/{Number(s.max_score)}
                        </span>
                      </div>
                    </div>
                  )}
                  {s.feedback && (
                    <p className="mt-4 whitespace-pre-wrap rounded-xl bg-fill/60 p-4 text-[14px] leading-6 text-ink-2">
                      {s.feedback}
                    </p>
                  )}
                  {s.status === "no_show" && (
                    <p className="mt-4 flex items-center gap-2 text-[14px] text-danger">
                      <XCircle className="size-4" />
                      The candidate didn't attend.
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <EmptyState
              title="No live sessions yet"
              body="Sessions appear once a live practical or interview is scheduled."
            />
          </Card>
        ))}

      {tab === "history" && (
        <Card className="p-6">
          <ol className="relative border-l border-hairline pl-6">
            {app.history.map((h) => {
              const s = APPLICATION_STATUS[h.to_status];
              return (
                <li key={h.id} className="relative pb-6 last:pb-0">
                  <span
                    className={clsx(
                      "absolute -left-[31px] top-1 grid size-[14px] place-items-center rounded-full ring-4 ring-surface",
                      s?.tone === "success" ? "bg-success" : s?.tone === "danger" ? "bg-danger" : "bg-accent",
                    )}
                  />
                  <div className="text-[15px] font-medium">
                    {s?.label ?? h.to_status}
                    {h.round_title && <span className="font-normal text-ink-2"> · {h.round_title}</span>}
                  </div>
                  <div className="text-[13px] text-ink-3">
                    {dateTime(h.created_at)}
                    {h.changed_by && ` · ${h.changed_by}`}
                  </div>
                  {h.note && <div className="mt-1 text-[14px] text-ink-2">{h.note}</div>}
                </li>
              );
            })}
          </ol>
          {app.decided_at && (
            <p className="mt-6 flex items-center gap-2 text-[13px] text-ink-2">
              <Award className="size-4" />
              Final decision on {date(app.decided_at)}
            </p>
          )}
        </Card>
      )}

      <AttemptReview attemptId={attempt} onClose={() => setAttempt(null)} />
      <OfferComposer
        open={composer}
        onClose={() => setComposer(false)}
        applicationId={app.id}
        candidateName={app.candidate.name}
      />
    </>
  );
}
