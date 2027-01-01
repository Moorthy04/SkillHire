import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Clock, GraduationCap, Mail, MapPin, Pencil, Phone, Plus } from "lucide-react";
import { useState } from "react";

import { SUGGESTED } from "@/components/candidate/platforms";
import {
  AchievementList,
  BrandTile,
  EducationList,
  ExperienceList,
  FeaturedGrid,
  LinkList,
} from "@/components/candidate/ProfileSections";
import {
  AboutSheet,
  AchievementSheet,
  BasicsSheet,
  EducationSheet,
  ExperienceSheet,
  FeaturedSheet,
  LinksSheet,
  MAX_FEATURED,
  ResumeSheet,
  SkillsSheet,
} from "@/components/candidate/ProfileSheets";
import { useTitle } from "@/components/domain";
import { AvatarPicker, Blank, FactList, ProfileSection } from "@/components/profile";
import { Button, buttonClass, Card, EmptyState, Handnote, IconButton, ProgressRing, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { byRecency, isPresent } from "@/lib/format";

/* What a recruiter expects to see, most important first. Mirrors CandidateProfile.completion on the server. */
const CHECKS = [
  { label: "Upload your résumé", sheet: "resume", done: (p) => !!p.resume },
  { label: "Add your skills", sheet: "skills", done: (p) => p.skills.length > 0 },
  { label: "Add a headline", sheet: "basics", done: (p) => !!p.headline },
  { label: "Add your education", sheet: "education", done: (p) => p.education.length > 0 },
  { label: "Add GitHub, LinkedIn or LeetCode", sheet: "links", done: (p) => p.links.length > 0 },
  { label: "Add your city", sheet: "basics", done: (p) => !!p.location },
  { label: "Add a phone number", sheet: "basics", done: (p) => !!p.user.phone },
];

function years(count) {
  const n = Number(count);
  return `${n % 1 ? n.toFixed(1) : n} ${n === 1 ? "year" : "years"}`;
}

export default function CandidateProfilePage() {
  useTitle("Profile");
  const query = useQuery({ queryKey: ["candidate", "profile"], queryFn: () => api.get("/profile/") });
  // `stamp` remounts a sheet each time it opens, so it starts from the saved profile; on close it stays put
  // long enough to animate out.
  const [sheet, setSheet] = useState({ kind: null, index: -1, options: null, stamp: 0 });

  if (query.isPending) return <ProfileSkeleton />;
  if (query.isError) {
    return (
      <EmptyState
        title="Your profile didn't load."
        body="Check your connection and try again."
        action={<Button onClick={() => query.refetch()}>Try again</Button>}
      />
    );
  }
  const profile = query.data;

  const open = (kind, index = -1, options = null) => setSheet((s) => ({ kind, index, options, stamp: s.stamp + 1 }));
  const close = () => setSheet((s) => ({ ...s, kind: null }));
  const sheetProps = (kind) => ({
    open: sheet.kind === kind,
    profile,
    index: sheet.index,
    options: sheet.options,
    onClose: close,
  });

  return (
    <div className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <IdentityCard profile={profile} onEdit={open} />

        <div className="min-w-0 space-y-6">
          {profile.completion < 100 && <Strength profile={profile} onFix={open} />}

          <ProfileSection title="About" action={<EditButton label="Edit about" onClick={() => open("about")} />}>
            {profile.about ? (
              <p className="text-[16px] leading-[1.6] text-pretty whitespace-pre-line">{profile.about}</p>
            ) : (
              <Blank onClick={() => open("about")} action="Write a few lines">
                What you do, what you're great at and what you're looking for next.
              </Blank>
            )}
          </ProfileSection>

          <ProfileSection
            title="Featured"
            action={
              profile.featured.length > 0 && (
                <AddButton onClick={() => open("featured")} disabled={profile.featured.length >= MAX_FEATURED}>
                  Add
                </AddButton>
              )
            }
          >
            <FeaturedGrid
              items={profile.featured}
              resume={profile.resume}
              onEdit={(i) => open("featured", i)}
              onResume={() => open("resume")}
              onAdd={() => open("featured")}
            />
          </ProfileSection>

          <ProfileSection title="Experience" action={<AddButton onClick={() => open("experience")}>Add role</AddButton>}>
            {profile.experience.length ? (
              <ExperienceList items={profile.experience} onEdit={(i) => open("experience", i)} />
            ) : (
              <Blank onClick={() => open("experience")} action="Add a role">
                Internships, part-time work and freelance projects all count.
              </Blank>
            )}
          </ProfileSection>

          <ProfileSection
            title="Education"
            action={<AddButton onClick={() => open("education")}>Add education</AddButton>}
          >
            {profile.education.length ? (
              <EducationList items={profile.education} onEdit={(i) => open("education", i)} />
            ) : (
              <Blank onClick={() => open("education")} action="Add education">
                Your college or school, the degree and when you finished.
              </Blank>
            )}
          </ProfileSection>

          <ProfileSection
            title="Achievements"
            action={<AddButton onClick={() => open("achievement")}>Add</AddButton>}
          >
            {profile.achievements.length ? (
              <AchievementList items={profile.achievements} onEdit={(i) => open("achievement", i)} />
            ) : (
              <Blank onClick={() => open("achievement")} action="Add one">
                Awards, certifications, contests and publications.
              </Blank>
            )}
          </ProfileSection>
        </div>
      </div>

      <BasicsSheet key={`basics-${sheet.stamp}`} {...sheetProps("basics")} onSwitch={open} />
      <LinksSheet key={`links-${sheet.stamp}`} {...sheetProps("links")} />
      <AboutSheet key={`about-${sheet.stamp}`} {...sheetProps("about")} />
      <SkillsSheet key={`skills-${sheet.stamp}`} {...sheetProps("skills")} />
      <ResumeSheet key={`resume-${sheet.stamp}`} {...sheetProps("resume")} />
      <FeaturedSheet key={`featured-${sheet.stamp}`} {...sheetProps("featured")} />
      <ExperienceSheet key={`experience-${sheet.stamp}`} {...sheetProps("experience")} />
      <EducationSheet key={`education-${sheet.stamp}`} {...sheetProps("education")} />
      <AchievementSheet key={`achievement-${sheet.stamp}`} {...sheetProps("achievement")} />
    </div>
  );
}

function EditButton({ label, onClick }) {
  return (
    <IconButton label={label} size="sm" onClick={onClick} className="-mr-1.5">
      <Pencil className="size-4" />
    </IconButton>
  );
}

function AddButton({ onClick, disabled, children }) {
  return (
    <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}

/* ------------------------------------------------------------------ identity card */

/** A part of the identity card with a small heading and its edit button. */
function CardPart({ title, editLabel, onEdit, children, className }) {
  return (
    <div className={className}>
      <div className="flex h-8 items-center justify-between">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        <EditButton label={editLabel} onClick={onEdit} />
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

/** The card on the left, like a LeetCode profile: who you are, the facts, your links and skills. */
function IdentityCard({ profile, onEdit }) {
  const qc = useQueryClient();
  const person = profile.user;
  const current = byRecency(profile.experience).find((e) => isPresent(e.end) && e.company);
  const school = byRecency(profile.education)[0];
  const facts = [
    profile.location && { icon: MapPin, text: profile.location },
    current && { icon: BriefcaseBusiness, text: `${current.title} at ${current.company}` },
    school?.school && { icon: GraduationCap, text: school.school },
    Number(profile.experience_years) > 0 && { icon: Clock, text: `${years(profile.experience_years)} of experience` },
    { icon: Mail, text: person.email },
    person.phone && { icon: Phone, text: person.phone },
  ].filter(Boolean);

  return (
    <Card className="@container p-6 sm:p-7 xl:sticky xl:top-24">
      <div className="flex flex-col gap-6 @xl:flex-row @xl:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <AvatarPicker
            person={person}
            onSaved={() => qc.invalidateQueries({ queryKey: ["candidate", "profile"] })}
          />
          <div className="min-w-0">
            <h1 className="text-[24px] leading-[1.15] font-bold tracking-[-0.025em] text-balance">
              {person.full_name}
            </h1>
            {profile.headline ? (
              <p className="mt-1 line-clamp-3 text-[14px] leading-[1.4] text-pretty text-ink-2">{profile.headline}</p>
            ) : (
              <button
                type="button"
                onClick={() => onEdit("basics")}
                className="mt-1 text-[14px] font-medium text-accent hover:underline"
              >
                Add a headline
              </button>
            )}
          </div>
        </div>
        <Button variant="secondary" className="w-full @xl:w-auto" onClick={() => onEdit("basics")}>
          Edit profile
        </Button>
      </div>

      <div className="mt-6 grid grid-cols-1 border-t border-hairline @xl:grid-cols-2 @xl:gap-x-10">
        <FactList items={facts} className="py-6" />
        <CardPart
          title="Links"
          editLabel="Edit links"
          onEdit={() => onEdit("links")}
          className="border-t border-hairline py-5 @xl:border-t-0"
        >
          {profile.links.length ? (
            <LinkList links={profile.links} />
          ) : (
            <button
              type="button"
              onClick={() => onEdit("links")}
              className="flex w-full items-center gap-3 rounded-xl bg-fill/60 p-3 text-left transition-colors hover:bg-fill focus-ring"
            >
              <span className="flex -space-x-1.5">
                {SUGGESTED.map((p) => (
                  <BrandTile key={p.id} brand={p.brand} icon={p.icon} size={28} className="ring-2 ring-surface" />
                ))}
              </span>
              <span className="min-w-0 truncate text-[14px] font-medium text-accent">Add your links</span>
            </button>
          )}
        </CardPart>
      </div>

      <CardPart
        title="Skills"
        editLabel="Edit skills"
        onEdit={() => onEdit("skills")}
        className="border-t border-hairline pt-5"
      >
        {profile.skills.length ? (
          <div className="flex flex-wrap gap-1.5">
            {profile.skills.map((s) => (
              <span key={s} className="rounded-full bg-fill px-3 py-1 text-[13px]">
                {s}
              </span>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onEdit("skills")}
            className="text-[14px] font-medium text-accent hover:underline"
          >
            Add your skills
          </button>
        )}
      </CardPart>
    </Card>
  );
}

/* ------------------------------------------------------------------ profile strength */

function Strength({ profile, onFix }) {
  const missing = CHECKS.filter((c) => !c.done(profile));
  return (
    <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
      <ProgressRing value={profile.completion} size={72} stroke={6}>
        <span className="text-[15px]">{profile.completion}%</span>
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-title-3">Finish your profile.</h2>
          {profile.completion >= 70 && (
            <Handnote size="sm" arrow={null} tilt={-4} delay={0.5}>
              almost there!
            </Handnote>
          )}
        </div>
        <p className="mt-0.5 text-[15px] text-ink-2">Recruiters see it with every application you send.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {missing.slice(0, 4).map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => onFix(c.sheet)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-[13px] font-medium whitespace-nowrap text-accent transition-[filter] hover:brightness-95 focus-ring"
            >
              <Plus className="size-3.5" strokeWidth={2.5} />
              {c.label}
            </button>
          ))}
          {missing.length > 4 && (
            <span className="inline-flex h-8 items-center px-1 text-[13px] text-ink-3">and {missing.length - 4} more</span>
          )}
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ loading */

/** One line of text as a placeholder: a box the height of the real line, a bar the height of its letters. */
function Line({ box, bar, className }) {
  return (
    <div className={`flex items-center ${box}`}>
      <Skeleton className={`max-w-full !rounded-full ${bar} ${className}`} />
    </div>
  );
}

/** The pencil beside a heading, drawn but not yet live. */
function StaticEdit() {
  return (
    <span aria-hidden className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-full text-ink-2">
      <Pencil className="size-4" />
    </span>
  );
}

/** An add button beside a heading, drawn but not yet live. */
function StaticAdd({ children }) {
  return (
    <span aria-hidden className={buttonClass("secondary", "sm", "pointer-events-none")}>
      <Plus className="size-3.5" />
      {children}
    </span>
  );
}

/** A small heading inside the identity card, as CardPart draws it. */
function PartHead({ title }) {
  return (
    <div className="flex h-8 items-center justify-between">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
      <StaticEdit />
    </div>
  );
}

/**
 * The profile before it loads, in the page's own wrappers. Headings and buttons are real; only what you've
 * written about yourself shimmers.
 */
function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="@container p-6 sm:p-7 xl:sticky xl:top-24">
          <div className="flex flex-col gap-6 @xl:flex-row @xl:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Skeleton className="size-20 shrink-0 !rounded-full" />
              <div className="min-w-0 flex-1">
                <Line box="h-7" bar="h-[17px]" className="w-40" />
                <div className="mt-1">
                  <Line box="h-5" bar="h-2.5" className="w-52" />
                  <Line box="h-5" bar="h-2.5" className="w-32" />
                </div>
              </div>
            </div>
            <span aria-hidden className={buttonClass("secondary", "md", "pointer-events-none w-full @xl:w-auto")}>
              Edit profile
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 border-t border-hairline @xl:grid-cols-2 @xl:gap-x-10">
            <ul className="space-y-3 py-6">
              {["w-36", "w-48", "w-44", "w-40"].map((w) => (
                <li key={w} className="flex items-start gap-3">
                  <Skeleton className="mt-0.5 size-4 shrink-0 !rounded-[5px]" />
                  <Line box="h-5" bar="h-2.5" className={w} />
                </li>
              ))}
            </ul>
            <div className="border-t border-hairline py-5 @xl:border-t-0">
              <PartHead title="Links" />
              <ul className="-mx-2 mt-2">
                {["w-14", "w-16", "w-[4.5rem]"].map((w, i) => (
                  <li key={w} className="flex h-11 items-center gap-3 px-2">
                    <Skeleton className="size-7 shrink-0 !rounded-[8px]" />
                    <Line box="h-5" bar="h-2.5" className={w} />
                    <span className="flex min-w-0 flex-1 justify-end">
                      <Line box="h-5" bar="h-2.5" className={i === 1 ? "w-16" : "w-24"} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-hairline pt-5">
            <PartHead title="Skills" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["w-16", "w-14", "w-20", "w-12", "w-[4.5rem]", "w-16"].map((w, i) => (
                <Skeleton key={i} className={`h-[27px] !rounded-full ${w}`} />
              ))}
            </div>
          </div>
        </Card>

        <div className="min-w-0 space-y-6">
          <ProfileSection title="About" action={<StaticEdit />}>
            {["w-full", "w-full", "w-2/3"].map((w, i) => (
              <Line key={i} box="h-[26px]" bar="h-3" className={w} />
            ))}
          </ProfileSection>

          <ProfileSection title="Featured" action={<StaticAdd>Add</StaticAdd>}>
            <div className="@container">
              <ul className="-mx-6 grid auto-cols-[78%] grid-flow-col gap-3 overflow-hidden px-6 @md:mx-0 @md:auto-cols-auto @md:grid-flow-row @md:grid-cols-2 @md:gap-4 @md:px-0 @3xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex min-w-0 flex-col overflow-hidden rounded-[20px] ring-1 ring-hairline">
                    <Skeleton className="h-[120px] !rounded-none" />
                    <div className="px-4 pt-3.5 pb-4">
                      <Line box="h-5" bar="h-[11px]" className={i === 1 ? "w-28" : "w-24"} />
                      <div className="mt-0.5">
                        <Line box="h-[19px]" bar="h-[9px]" className="w-20" />
                      </div>
                      <div className="mt-2">
                        <Line box="h-5" bar="h-2.5" className="w-full" />
                        <Line box="h-5" bar="h-2.5" className="w-3/5" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </ProfileSection>

          <ProfileSection title="Experience" action={<StaticAdd>Add role</StaticAdd>}>
            <ol className="divide-y divide-hairline">
              {[0, 1].map((i) => (
                <li key={i} className="flex gap-4 py-5 first:pt-0 last:pb-0">
                  <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
                  <div className="min-w-0 flex-1">
                    <Line box="h-[21px]" bar="h-3" className={i ? "w-40" : "w-52"} />
                    <div className="mt-0.5">
                      <Line box="h-[21px]" bar="h-2.5" className="w-32" />
                    </div>
                    <div className="mt-0.5">
                      <Line box="h-[19px]" bar="h-[9px]" className="w-28" />
                    </div>
                    <div className="mt-2.5">
                      <Line box="h-[22px]" bar="h-2.5" className="w-full" />
                      <Line box="h-[22px]" bar="h-2.5" className="w-4/5" />
                    </div>
                  </div>
                  <StaticEdit />
                </li>
              ))}
            </ol>
          </ProfileSection>

          <ProfileSection title="Education" action={<StaticAdd>Add education</StaticAdd>}>
            <ol className="divide-y divide-hairline">
              <li className="flex gap-4">
                <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
                <div className="min-w-0 flex-1">
                  <Line box="h-[21px]" bar="h-3" className="w-56" />
                  <div className="mt-0.5">
                    <Line box="h-[21px]" bar="h-2.5" className="w-40" />
                  </div>
                  <div className="mt-0.5">
                    <Line box="h-[19px]" bar="h-[9px]" className="w-24" />
                  </div>
                </div>
                <StaticEdit />
              </li>
            </ol>
          </ProfileSection>
        </div>
      </div>
    </div>
  );
}
