import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { BadgeCheck, Building2, CalendarDays, Globe, Mail, MapPin, Pencil, Phone, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import { JobStatusBadge } from "@/components/hr-jobs/shared";
import { ActivityFeed } from "@/components/hr/ActivityFeed";
import { Agenda } from "@/components/hr/Agenda";
import { TextLink } from "@/components/layout/Masthead";
import {
  AvatarPicker,
  Blank,
  errorsFrom,
  FactList,
  FormSheet,
  ProfileSection,
  shortUrl,
} from "@/components/profile";
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  LinkedinIcon,
  OrgLogo,
  Textarea,
  Skeleton,
  buttonClass,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { plural } from "@/lib/format";

const MEMBER_ROLE = { owner: "Owner", recruiter: "Recruiter", interviewer: "Interviewer" };

const STATS = [
  { key: "jobs_posted", label: "Jobs posted" },
  { key: "candidates", label: "Candidates" },
  { key: "interviews", label: "Interviews" },
  { key: "decisions", label: "Decisions" },
  { key: "offers", label: "Offers sent" },
  { key: "hires", label: "Hires" },
];

export default function HrProfilePage() {
  useTitle("Your profile");
  const query = useQuery({ queryKey: ["hr", "profile"], queryFn: () => api.get("/hr/profile/") });
  const [sheet, setSheet] = useState({ kind: null, stamp: 0 });

  if (query.isPending) return <HrProfileSkeleton />;
  if (query.isError) {
    return (
      <EmptyState
        title="Your profile didn't load."
        body="Check your connection and try again."
        action={<Button onClick={() => query.refetch()}>Try again</Button>}
      />
    );
  }
  const data = query.data;
  const open = (kind) => setSheet((s) => ({ kind, stamp: s.stamp + 1 }));
  const close = () => setSheet((s) => ({ ...s, kind: null }));

  return (
    <div className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:sticky xl:top-24 xl:grid-cols-1">
          <IdentityCard data={data} onEdit={() => open("basics")} />
          <CompanyCard company={data.company} />
        </div>

        <div className="space-y-6">
          <Stats stats={data.stats} />

          <ProfileSection
            title="About"
            action={
              <IconButton label="Edit about" size="sm" onClick={() => open("bio")} className="-mr-1.5">
                <Pencil className="size-4" />
              </IconButton>
            }
          >
            {data.user.bio ? (
              <p className="text-[16px] leading-[1.6] text-pretty whitespace-pre-line">{data.user.bio}</p>
            ) : (
              <Blank onClick={() => open("bio")} action="Write a few lines">
                What you hire for and how you like to run interviews.
              </Blank>
            )}
          </ProfileSection>

          <ProfileSection title="Coming up" action={<TextLink to="/hr/sessions">All sessions</TextLink>}>
            <Agenda items={data.schedule} empty="Nothing booked with you." showInterviewer={false} flush />
          </ProfileSection>

          <ProfileSection title="Jobs you posted" action={<TextLink to="/hr/jobs">All jobs</TextLink>}>
            <JobList jobs={data.jobs} />
          </ProfileSection>

          <ProfileSection title="Your recent activity">
            <ActivityFeed events={data.activity} me={data.user.full_name} empty="Nothing yet." flush />
          </ProfileSection>
        </div>
      </div>

      <BasicsSheet key={`basics-${sheet.stamp}`} open={sheet.kind === "basics"} user={data.user} onClose={close} />
      <BioSheet key={`bio-${sheet.stamp}`} open={sheet.kind === "bio"} user={data.user} onClose={close} />
    </div>
  );
}

function IdentityCard({ data, onEdit }) {
  const qc = useQueryClient();
  const { user, member, company } = data;
  const facts = [
    user.location && { icon: MapPin, text: user.location },
    { icon: Building2, text: `${company.name} · ${MEMBER_ROLE[member.role] ?? "Member"}` },
    { icon: CalendarDays, text: `Joined ${format(new Date(member.since), "MMMM yyyy")}` },
    { icon: Mail, text: user.email },
    user.phone && { icon: Phone, text: user.phone },
  ].filter(Boolean);
  return (
    <Card className="p-6 sm:p-7">
      <div className="flex items-center gap-4">
        <AvatarPicker person={user} onSaved={() => qc.invalidateQueries({ queryKey: ["hr", "profile"] })} />
        <div className="min-w-0">
          <h1 className="text-[24px] leading-[1.15] font-bold tracking-[-0.025em] text-balance">{user.full_name}</h1>
          {user.title ? (
            <p className="mt-1 text-[14px] leading-[1.4] text-ink-2">{user.title}</p>
          ) : (
            <button type="button" onClick={onEdit} className="mt-1 text-[14px] font-medium text-accent hover:underline">
              Add your job title
            </button>
          )}
        </div>
      </div>
      <Button variant="secondary" className="mt-6 w-full" onClick={onEdit}>
        Edit profile
      </Button>
      <FactList items={facts} className="mt-6 border-t border-hairline pt-6" />
      {user.linkedin_url && (
        <FactList
          items={[{ icon: LinkedinIcon, label: "LinkedIn", text: shortUrl(user.linkedin_url), href: user.linkedin_url }]}
          className="mt-6 border-t border-hairline pt-6"
        />
      )}
    </Card>
  );
}

function CompanyCard({ company }) {
  const facts = [
    company.industry && { icon: Building2, text: [company.industry, company.size && `${company.size} people`].filter(Boolean).join(" · ") },
    company.city && { icon: MapPin, text: company.city },
    { icon: Users, text: `${plural(company.team, "person", "people")} on SkillHire` },
  ].filter(Boolean);
  return (
    <Card className="p-6 sm:p-7">
      <div className="flex items-center gap-3.5">
        <OrgLogo name={company.name} src={company.logo} size={48} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[17px] font-semibold tracking-[-0.015em]">{company.name}</h2>
            {company.status === "verified" && (
              <BadgeCheck className="size-[18px] shrink-0 text-accent" aria-label="Verified company" />
            )}
          </div>
          {company.website && (
            <a
              href={company.website}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex max-w-full items-center gap-1 text-[13px] text-ink-2 hover:text-ink hover:underline"
            >
              <Globe className="size-3.5 shrink-0" />
              <span className="truncate">{shortUrl(company.website)}</span>
            </a>
          )}
        </div>
      </div>
      <FactList items={facts} className="mt-5" />
      <div className="mt-5 border-t border-hairline pt-4">
        <TextLink to="/hr/settings">Company settings</TextLink>
      </div>
    </Card>
  );
}

/** Six numbers in a hairline grid, like the stat panel on a LeetCode profile. */
function Stats({ stats }) {
  return (
    <section aria-label="Your numbers" className="card overflow-hidden">
      <dl className="grid grid-cols-2 gap-px bg-hairline sm:grid-cols-3">
        {STATS.map((s) => (
          <div key={s.key} className="bg-surface px-6 py-5 sm:px-7 sm:py-6">
            <dt className="text-[13px] font-medium text-ink-2">{s.label}</dt>
            <dd className="mt-1.5 text-[34px] leading-none font-bold tracking-[-0.04em] tabular-nums">
              {stats[s.key]}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function JobList({ jobs }) {
  if (!jobs.length) {
    return <p className="text-[15px] text-ink-2">Jobs you post will show up here.</p>;
  }
  return (
    <ul className="-mx-3 divide-y divide-hairline">
      {jobs.map((job) => (
        <li key={job.id}>
          <Link
            to={job.status === "draft" ? `/hr/jobs/${job.id}/edit` : `/hr/jobs/${job.id}`}
            className="flex items-center gap-4 rounded-xl px-3 py-3.5 transition-colors hover:bg-fill/60"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">{job.title}</div>
              <div className="mt-0.5 text-[13px] text-ink-2">
                {plural(job.applicants, "applicant")} · posted {format(new Date(job.created_at), "d MMM")}
              </div>
            </div>
            <JobStatusBadge status={job.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ sheets */

function useSaveMe(onDone) {
  const qc = useQueryClient();
  const [errors, setErrors] = useState({});
  const mutation = useMutation({
    mutationFn: (payload) => api.patch("/auth/me/", payload),
    onSuccess: (me) => {
      qc.setQueryData(["me"], me);
      qc.invalidateQueries({ queryKey: ["hr", "profile"] });
      toast.success("Saved");
      onDone();
    },
    onError: (e) => {
      setErrors(errorsFrom(e));
      toast.error(errorMessage(e));
    },
  });
  const clear = (key) => setErrors(({ [key]: _, ...rest }) => rest);
  return { save: mutation.mutate, saving: mutation.isPending, errors, clear };
}

function BasicsSheet({ open, user, onClose }) {
  const [draft, setDraft] = useState(() => ({
    first_name: user.first_name,
    last_name: user.last_name,
    title: user.title,
    location: user.location,
    phone: user.phone,
    linkedin_url: user.linkedin_url,
  }));
  const { save, saving, errors, clear } = useSaveMe(onClose);
  const field = (key) => ({
    value: draft[key] ?? "",
    error: errors[key],
    onChange: (e) => {
      setDraft((d) => ({ ...d, [key]: e.target.value }));
      clear(key);
    },
  });
  return (
    <FormSheet open={open} onClose={onClose} title="Edit profile" saving={saving} onSave={() => save(draft)}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="First name" required autoComplete="given-name" {...field("first_name")} />
        <Input label="Last name" autoComplete="family-name" {...field("last_name")} />
        <Input
          label="Job title"
          hint="Like Head of Talent or Engineering Manager"
          containerClassName="sm:col-span-2"
          {...field("title")}
        />
        <Input label="City" autoComplete="address-level2" {...field("location")} />
        <Input label="Phone" type="tel" autoComplete="tel" {...field("phone")} />
        <Input label="LinkedIn" type="url" inputMode="url" containerClassName="sm:col-span-2" {...field("linkedin_url")} />
      </div>
    </FormSheet>
  );
}

function BioSheet({ open, user, onClose }) {
  const [bio, setBio] = useState(user.bio ?? "");
  const { save, saving, errors } = useSaveMe(onClose);
  return (
    <FormSheet open={open} onClose={onClose} title="About" saving={saving} onSave={() => save({ bio })}>
      <Textarea
        label="About you"
        value={bio}
        error={errors.bio}
        onChange={(e) => setBio(e.target.value)}
        minRows={6}
      />
    </FormSheet>
  );
}

/* ------------------------------------------------------------------ loading */

function FactsSkeleton({ widths, className }) {
  return (
    <ul className={`space-y-3 ${className ?? ""}`}>
      {widths.map((w, i) => (
        <li key={i} className="flex h-5 items-center gap-3">
          <Skeleton className="size-4 shrink-0 !rounded-[5px]" />
          <Skeleton className="h-3.5 !rounded-full" style={{ width: w }} />
        </li>
      ))}
    </ul>
  );
}

/** The profile before it arrives: the real headings, labels and links, with your details and numbers shimmering. */
function HrProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-1">
          <div className="card p-6 sm:p-7">
            <div className="flex items-center gap-4">
              <Skeleton className="size-20 shrink-0 !rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-7 w-36 !rounded-lg" />
                <Skeleton className="mt-2 h-3.5 w-28 !rounded-full" />
              </div>
            </div>
            <span aria-hidden className={buttonClass("secondary", "md", "mt-6 w-full")}>
              Edit profile
            </span>
            <FactsSkeleton widths={[120, 176, 132, 168]} className="mt-6 border-t border-hairline pt-6" />
          </div>
          <div className="card p-6 sm:p-7">
            <div className="flex items-center gap-3.5">
              <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-32 !rounded-full" />
                <Skeleton className="mt-2 h-3 w-24 !rounded-full" />
              </div>
            </div>
            <FactsSkeleton widths={[150, 96, 160]} className="mt-5" />
            <div className="mt-5 border-t border-hairline pt-4">
              <TextLink to="/hr/settings">Company settings</TextLink>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="grid grid-cols-2 gap-px bg-hairline sm:grid-cols-3">
              {STATS.map((stat) => (
                <div key={stat.key} className="bg-surface px-6 py-5 sm:px-7 sm:py-6">
                  <div className="text-[13px] font-medium text-ink-2">{stat.label}</div>
                  <Skeleton className="mt-2 h-[30px] w-10 !rounded-lg" />
                </div>
              ))}
            </div>
          </section>

          <ProfileSection title="About">
            <div className="space-y-3">
              <Skeleton className="h-4 w-full !rounded-full" />
              <Skeleton className="h-4 w-4/5 !rounded-full" />
            </div>
          </ProfileSection>

          <ProfileSection title="Coming up" action={<TextLink to="/hr/sessions">All sessions</TextLink>}>
            <div className="flex items-start gap-4">
              <Skeleton className="mt-0.5 h-[50px] w-12 shrink-0 !rounded-[12px]" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3.5 w-20 !rounded-full" />
                <ul className="mt-2 space-y-1">
                  {[0, 1].map((i) => (
                    <li key={i} className="flex items-center gap-3 py-2">
                      <Skeleton className="h-3.5 w-[66px] shrink-0 !rounded-full" />
                      <Skeleton className="size-8 shrink-0 !rounded-full" />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-28 !rounded-full" />
                        <Skeleton className="h-3 w-40 max-w-full !rounded-full" />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </ProfileSection>

          <ProfileSection title="Jobs you posted" action={<TextLink to="/hr/jobs">All jobs</TextLink>}>
            <ul className="-mx-3 divide-y divide-hairline">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-4 px-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-48 max-w-full !rounded-full" />
                    <Skeleton className="mt-2 h-3 w-36 max-w-full !rounded-full" />
                  </div>
                  <Skeleton className="h-6 w-16 shrink-0 !rounded-full" />
                </li>
              ))}
            </ul>
          </ProfileSection>

          <ProfileSection title="Your recent activity">
            <Skeleton className="h-3 w-12 !rounded-full" />
            <ul className="mt-2">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-start gap-3 py-2">
                  <Skeleton className="size-9 shrink-0 !rounded-full" />
                  <div className="min-w-0 flex-1 space-y-2 pt-1">
                    <Skeleton className="h-3.5 w-64 max-w-full !rounded-full" />
                    <Skeleton className="h-3 w-32 !rounded-full" />
                  </div>
                </li>
              ))}
            </ul>
          </ProfileSection>
        </div>
      </div>
    </div>
  );
}
